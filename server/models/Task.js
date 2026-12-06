const { pool } = require('../config/db');
const { dateInZone, addDays, weekday, safeTimeZone } = require('../utils/time');
const { nextOccurrence } = require('../utils/recurrence');

const MAX_LIMIT = 500;
const MAX_SUBTASKS = 50;

// Accept 'YYYY-MM-DD' or a full ISO timestamp and keep only the calendar date
const toDateOnly = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : value;

const clampLimit = (limit, fallback) => {
  const n = parseInt(limit, 10);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(n, MAX_LIMIT);
};

// Escape LIKE wildcards so a search term is matched literally
const escapeLike = (term) => String(term).replace(/[\\%_]/g, (ch) => `\\${ch}`);

// Lower-case, trimmed, de-duplicated tags (max 10, 30 chars each)
const normalizeTags = (tags) => {
  if (!Array.isArray(tags)) return [];
  const clean = tags
    .map((t) => String(t).trim().replace(/^#/, '').toLowerCase().slice(0, 30))
    .filter(Boolean);
  return [...new Set(clean)].slice(0, 10);
};

// Every task read includes its subtasks as a JSON array
const TASK_COLUMNS = `t.*,
  COALESCE((
    SELECT json_agg(json_build_object('id', s.id, 'title', s.title, 'done', s.done) ORDER BY s.position, s.id)
    FROM subtasks s WHERE s."taskId" = t.id
  ), '[]'::json) AS subtasks`;

const parseTask = (task) => {
  if (!task) return null;
  const parsed = { ...task };
  parsed._id = parsed.id;
  parsed.reminderEnabled = !!parsed.reminderEnabled;
  parsed.reminderSent = !!parsed.reminderSent;
  parsed.order = parseInt(parsed.order) || 0;
  parsed.tags = parsed.tags || [];
  parsed.subtasks = parsed.subtasks || [];
  parsed.recurrence = parsed.recurrence || null;
  if (parsed.userSettings && typeof parsed.userSettings === 'string') {
    try { parsed.userSettings = JSON.parse(parsed.userSettings); } catch { parsed.userSettings = {}; }
  }
  return parsed;
};

// Replace a task's subtasks with `items` ([{ id?, title, done }]) inside an open transaction.
// Items with an id that belongs to the task are updated; others are inserted; missing ones are deleted.
const replaceSubtasks = async (client, taskId, items) => {
  const list = (Array.isArray(items) ? items : [])
    .map((s) => ({ id: Number.isInteger(s?.id) ? s.id : null, title: String(s?.title || '').trim().slice(0, 200), done: !!s?.done }))
    .filter((s) => s.title)
    .slice(0, MAX_SUBTASKS);

  const keepIds = list.filter((s) => s.id).map((s) => s.id);
  await client.query('DELETE FROM subtasks WHERE "taskId" = $1 AND NOT (id = ANY($2::int[]))', [taskId, keepIds]);

  for (const [position, s] of list.entries()) {
    if (s.id) {
      const res = await client.query(
        'UPDATE subtasks SET title = $1, done = $2, position = $3 WHERE id = $4 AND "taskId" = $5',
        [s.title, s.done, position, s.id, taskId]
      );
      if (res.rowCount === 1) continue;
    }
    await client.query('INSERT INTO subtasks ("taskId", title, done, position) VALUES ($1, $2, $3, $4)', [
      taskId,
      s.title,
      s.done,
      position,
    ]);
  }
};

const withTransaction = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const insertTask = async (client, data) => {
  const { rows } = await client.query(
    `INSERT INTO tasks ("userId", title, description, "dueDate", time, priority, status, category,
                        "reminderEnabled", "order", tags, recurrence)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9,
             COALESCE($10::int, (SELECT COALESCE(MAX("order") + 1, 0) FROM tasks WHERE "userId" = $1)),
             $11, $12)
     RETURNING id`,
    [
      data.userId,
      data.title,
      data.description || '',
      toDateOnly(data.dueDate),
      data.time || '09:00',
      data.priority || 'medium',
      data.status || 'pending',
      data.category || 'general',
      data.reminderEnabled !== false,
      Number.isInteger(data.order) ? data.order : null,
      normalizeTags(data.tags),
      data.recurrence ? JSON.stringify(data.recurrence) : null,
    ]
  );
  const id = rows[0].id;
  if (data.subtasks) await replaceSubtasks(client, id, data.subtasks);
  return id;
};

class Task {
  static async create(taskData) {
    const id = await withTransaction((client) => insertTask(client, taskData));
    return this.findById(id);
  }

  static async findById(id) {
    const result = await pool.query(`SELECT ${TASK_COLUMNS} FROM tasks t WHERE t.id = $1`, [id]);
    return parseTask(result.rows[0]);
  }

  static async findAll(userId, options = {}) {
    let query = `SELECT ${TASK_COLUMNS} FROM tasks t WHERE t."userId" = $1`;
    const params = [userId];

    if (options.status) {
      params.push(options.status);
      query += ` AND t.status = $${params.length}`;
    }
    if (options.priority) {
      params.push(options.priority);
      query += ` AND t.priority = $${params.length}`;
    }
    if (options.category) {
      params.push(options.category);
      query += ` AND t.category = $${params.length}`;
    }
    if (options.tag) {
      params.push(String(options.tag).toLowerCase());
      query += ` AND $${params.length} = ANY(t.tags)`;
    }
    if (options.search) {
      params.push(`%${escapeLike(options.search)}%`);
      query += ` AND t.title ILIKE $${params.length}`;
    }

    params.push(clampLimit(options.limit, MAX_LIMIT));
    query += ` ORDER BY t."dueDate" ASC, t.time ASC, t."order" ASC LIMIT $${params.length}`;

    const result = await pool.query(query, params);
    return result.rows.map(parseTask);
  }

  static findByUserId(userId) {
    return this.findAll(userId);
  }

  // "Today" is the user's local date in their time zone
  static async getTodayTasks(userId, timeZone) {
    const result = await pool.query(
      `SELECT ${TASK_COLUMNS} FROM tasks t
       WHERE t."userId" = $1 AND t."dueDate" = $2::date
       ORDER BY t.time ASC, t."order" ASC`,
      [userId, dateInZone(timeZone)]
    );
    return result.rows.map(parseTask);
  }

  // Pending tasks due after today; when `days` is given, only those due within that many days
  static async getUpcomingTasks(userId, days, timeZone) {
    const window = Number.isFinite(days) && days > 0 ? Math.min(days, 3660) : null;
    const result = await pool.query(
      `SELECT ${TASK_COLUMNS} FROM tasks t
       WHERE t."userId" = $1 AND t."dueDate" > $2::date AND t.status = 'pending'
         AND ($3::int IS NULL OR t."dueDate" <= $2::date + $3::int)
       ORDER BY t."dueDate" ASC, t.time ASC
       LIMIT ${MAX_LIMIT}`,
      [userId, dateInZone(timeZone), window]
    );
    return result.rows.map(parseTask);
  }

  static async getCompletedTasks(userId, limit = 50) {
    const result = await pool.query(
      `SELECT ${TASK_COLUMNS} FROM tasks t
       WHERE t."userId" = $1 AND t.status = 'completed'
       ORDER BY t."completedAt" DESC NULLS LAST
       LIMIT $2`,
      [userId, clampLimit(limit, 50)]
    );
    return result.rows.map(parseTask);
  }

  static async getCalendarTasks(userId, startDate, endDate) {
    const result = await pool.query(
      `SELECT ${TASK_COLUMNS} FROM tasks t
       WHERE t."userId" = $1 AND t."dueDate" BETWEEN $2::date AND $3::date
       ORDER BY t."dueDate" ASC, t.time ASC`,
      [userId, toDateOnly(startDate), toDateOnly(endDate)]
    );
    return result.rows.map(parseTask);
  }

  // Distinct tags used by a user, most used first
  static async getTags(userId) {
    const { rows } = await pool.query(
      `SELECT tag, COUNT(*)::int AS count
       FROM tasks, unnest(tags) AS tag
       WHERE "userId" = $1
       GROUP BY tag
       ORDER BY count DESC, tag ASC
       LIMIT 100`,
      [userId]
    );
    return rows;
  }

  static async getStats(userId, timeZone) {
    const tz = safeTimeZone(timeZone);
    const today = dateInZone(tz);
    const startOfWeek = addDays(today, -weekday(today)); // Sunday
    const endOfWeek = addDays(startOfWeek, 6);

    // All counters in a single pass over the user's tasks
    const { rows } = await pool.query(
      `SELECT
         COUNT(*)                                                              AS total,
         COUNT(*) FILTER (WHERE status = 'completed')                          AS completed,
         COUNT(*) FILTER (WHERE status = 'pending')                            AS pending,
         COUNT(*) FILTER (WHERE "dueDate" = $2::date)                          AS today_total,
         COUNT(*) FILTER (WHERE "dueDate" = $2::date AND status = 'completed') AS today_completed,
         COUNT(*) FILTER (WHERE status = 'completed'
                            AND ("completedAt" AT TIME ZONE $5)::date BETWEEN $3::date AND $4::date) AS week_completed,
         COUNT(*) FILTER (WHERE priority = 'high' AND status = 'pending')      AS high,
         COUNT(*) FILTER (WHERE priority = 'medium' AND status = 'pending')    AS medium,
         COUNT(*) FILTER (WHERE priority = 'low' AND status = 'pending')       AS low
       FROM tasks WHERE "userId" = $1`,
      [userId, today, startOfWeek, endOfWeek, tz]
    );
    const c = rows[0];

    const totalTasks = parseInt(c.total);
    const completedTasks = parseInt(c.completed);
    const todayTasks = parseInt(c.today_total);
    const todayCompleted = parseInt(c.today_completed);

    return {
      total: totalTasks,
      completed: completedTasks,
      pending: parseInt(c.pending),
      today: {
        total: todayTasks,
        completed: todayCompleted,
        pending: todayTasks - todayCompleted
      },
      week: {
        completed: parseInt(c.week_completed)
      },
      priority: {
        high: parseInt(c.high),
        medium: parseInt(c.medium),
        low: parseInt(c.low)
      },
      completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
    };
  }

  // Per-day counts for the last 7 days in the user's time zone, oldest first:
  // tasks completed that day and tasks due that day.
  static async getLast7DaysActivity(userId, timeZone) {
    const tz = safeTimeZone(timeZone);
    const { rows } = await pool.query(
      `SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
              COUNT(t.id) FILTER (WHERE t.status = 'completed'
                                    AND (t."completedAt" AT TIME ZONE $3)::date = d.day) AS completed,
              COUNT(t.id) FILTER (WHERE t."dueDate" = d.day)                          AS total
       FROM (SELECT generate_series($2::date - 6, $2::date, interval '1 day')::date AS day) AS d
       LEFT JOIN tasks t
         ON t."userId" = $1
        AND (t."dueDate" = d.day OR (t."completedAt" AT TIME ZONE $3)::date = d.day)
       GROUP BY d.day
       ORDER BY d.day`,
      [userId, dateInZone(tz), tz]
    );

    return rows.map((r) => ({
      date: r.date,
      day: new Date(`${r.date}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
      completed: parseInt(r.completed),
      total: parseInt(r.total),
    }));
  }

  // Update fields (and optionally replace subtasks). Returns the full task.
  static async update(id, updateData) {
    const allowedFields = ['title', 'description', 'dueDate', 'time', 'priority', 'status', 'category',
      'reminderEnabled', 'reminderSent', 'order', 'completedAt', 'tags', 'recurrence'];
    const updates = [];
    const values = [];

    for (const field of allowedFields) {
      if (updateData[field] === undefined) continue;
      let value = updateData[field];
      if (field === 'reminderEnabled' || field === 'reminderSent') value = !!value;
      else if (field === 'dueDate') value = toDateOnly(value);
      else if (field === 'tags') value = normalizeTags(value);
      else if (field === 'recurrence') value = value ? JSON.stringify(value) : null;
      values.push(value);
      updates.push(`"${field}" = $${values.length}`);
    }

    // A new rule or new date starts a fresh series link
    if (updateData.recurrence !== undefined || updateData.dueDate !== undefined) {
      updates.push('"spawnedNextId" = NULL');
    }

    await withTransaction(async (client) => {
      if (updates.length) {
        values.push(id);
        await client.query(
          `UPDATE tasks SET ${updates.join(', ')}, "updatedAt" = CURRENT_TIMESTAMP WHERE id = $${values.length}`,
          values
        );
      }
      if (updateData.subtasks !== undefined) await replaceSubtasks(client, id, updateData.subtasks);
    });

    return this.findById(id);
  }

  // For a completed recurring task, create the next occurrence once.
  // Returns the new task, or null if the task doesn't repeat, the series ended, or it was already created.
  static async spawnNextOccurrence(id) {
    const newId = await withTransaction(async (client) => {
      // Lock the row so two concurrent completions can't both create the next occurrence
      const { rows } = await client.query(
        `SELECT * FROM tasks WHERE id = $1 AND status = 'completed' AND recurrence IS NOT NULL
           AND "spawnedNextId" IS NULL FOR UPDATE`,
        [id]
      );
      const task = rows[0];
      if (!task) return null;

      const nextDate = nextOccurrence(task.dueDate, task.recurrence);
      if (!nextDate) return null;

      const { rows: subs } = await client.query(
        'SELECT title FROM subtasks WHERE "taskId" = $1 ORDER BY position, id',
        [id]
      );
      const createdId = await insertTask(client, {
        userId: task.userId,
        title: task.title,
        description: task.description,
        dueDate: nextDate,
        time: task.time,
        priority: task.priority,
        category: task.category,
        reminderEnabled: task.reminderEnabled,
        tags: task.tags,
        recurrence: task.recurrence,
        subtasks: subs.map((s) => ({ title: s.title, done: false })),
      });
      await client.query('UPDATE tasks SET "spawnedNextId" = $1 WHERE id = $2', [createdId, id]);
      return createdId;
    });
    return newId ? this.findById(newId) : null;
  }

  // Toggle completion. Completing a recurring task also creates its next occurrence.
  // Returns { task, nextTask }.
  static async toggleComplete(id) {
    const task = await this.findById(id);
    if (!task) return { task: null, nextTask: null };

    if (task.status === 'completed') {
      const updated = await this.update(id, { status: 'pending', completedAt: null });
      return { task: updated, nextTask: null };
    }

    const updated = await this.update(id, { status: 'completed', completedAt: new Date().toISOString() });
    const nextTask = await this.spawnNextOccurrence(id);
    return { task: nextTask ? await this.findById(id) : updated, nextTask };
  }

  // Set one subtask's done flag; only if the parent task belongs to userId
  static async setSubtaskDone(userId, taskId, subtaskId, done) {
    const result = await pool.query(
      `UPDATE subtasks s SET done = $1
       FROM tasks t
       WHERE s.id = $2 AND s."taskId" = $3 AND t.id = s."taskId" AND t."userId" = $4
       RETURNING s.id`,
      [!!done, subtaskId, taskId, userId]
    );
    return result.rowCount === 1 ? this.findById(taskId) : null;
  }

  static async delete(id) {
    const result = await pool.query('DELETE FROM tasks WHERE id = $1', [id]);
    return result.rowCount > 0;
  }

  // Apply the same field updates to many tasks owned by userId. Returns the number updated.
  static async bulkUpdateForUser(userId, ids, updateData) {
    const columns = { status: 'status', priority: 'priority', category: 'category', dueDate: '"dueDate"' };
    const sets = [];
    const values = [ids, userId];

    for (const [field, column] of Object.entries(columns)) {
      if (updateData[field] !== undefined) {
        values.push(field === 'dueDate' ? toDateOnly(updateData[field]) : updateData[field]);
        sets.push(`${column} = $${values.length}`);
      }
    }
    if (updateData.status !== undefined) {
      sets.push(
        updateData.status === 'completed'
          ? '"completedAt" = COALESCE("completedAt", CURRENT_TIMESTAMP)'
          : '"completedAt" = NULL'
      );
    }
    if (sets.length === 0) return 0;

    const result = await pool.query(
      `UPDATE tasks SET ${sets.join(', ')}, "updatedAt" = CURRENT_TIMESTAMP
       WHERE id = ANY($1::int[]) AND "userId" = $2`,
      values
    );
    return result.rowCount;
  }

  // Delete many tasks owned by userId. Returns the number deleted.
  static async bulkDeleteForUser(userId, ids) {
    const result = await pool.query('DELETE FROM tasks WHERE id = ANY($1::int[]) AND "userId" = $2', [ids, userId]);
    return result.rowCount;
  }

  // Update "order" (and optionally status/priority, for board drag-and-drop) for many
  // tasks in one query; rows not owned by userId are ignored
  static async reorderForUser(userId, taskOrders) {
    const ids = taskOrders.map((t) => parseInt(t.id, 10));
    const orders = taskOrders.map((t) => parseInt(t.order, 10) || 0);
    const priorities = taskOrders.map((t) => (['low', 'medium', 'high'].includes(t.priority) ? t.priority : null));
    if (ids.some(Number.isNaN)) return 0;

    const result = await pool.query(
      `UPDATE tasks AS t
       SET "order" = v.ord,
           priority = COALESCE(v.pri, t.priority),
           "updatedAt" = CURRENT_TIMESTAMP
       FROM unnest($1::int[], $2::int[], $3::text[]) AS v(id, ord, pri)
       WHERE t.id = v.id AND t."userId" = $4`,
      [ids, orders, priorities, userId]
    );
    return result.rowCount;
  }

  // Pending, unsent reminders due around today (any time zone), with owner details.
  // The reminder job decides per task whether it's due now in the owner's time zone.
  static async getTasksNeedingReminders() {
    const utcToday = dateInZone('UTC');
    const result = await pool.query(
      `SELECT t.*, u.email AS "userEmail", u.name AS "userName", u.settings AS "userSettings",
              u.status AS "userStatus", u.timezone AS "userTimezone"
       FROM tasks t
       JOIN users u ON t."userId" = u.id
       WHERE t."reminderEnabled"
       AND NOT t."reminderSent"
       AND t.status = 'pending'
       AND t."dueDate" BETWEEN $1::date - 1 AND $1::date + 1`,
      [utcToday]
    );
    return result.rows.map(parseTask);
  }

  // Atomically claim a reminder: true only for the caller that flips the flag, so
  // concurrent app instances never send the same reminder twice.
  static async markReminderSent(id) {
    const result = await pool.query(
      'UPDATE tasks SET "reminderSent" = true WHERE id = $1 AND NOT "reminderSent" RETURNING id',
      [id]
    );
    return result.rowCount === 1;
  }

  static _parseTask(task) {
    return parseTask(task);
  }
}

Task.normalizeTags = normalizeTags;
module.exports = Task;
