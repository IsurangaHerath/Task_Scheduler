const { pool } = require('../config/db');

const MAX_LIMIT = 500;

// Accept 'YYYY-MM-DD' or a full ISO timestamp and keep only the calendar date
const toDateOnly = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : value;

const clampLimit = (limit, fallback) => {
  const n = parseInt(limit, 10);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(n, MAX_LIMIT);
};

const todayString = () => new Date().toISOString().split('T')[0];

// Escape LIKE wildcards so a search term is matched literally
const escapeLike = (term) => String(term).replace(/[\\%_]/g, (ch) => `\\${ch}`);

class Task {
  static async create(taskData) {
    const { userId, title, description, dueDate, time, priority, status, category, reminderEnabled, order } = taskData;

    // When no order is given, append after the user's current last task (single query)
    const result = await pool.query(
      `INSERT INTO tasks ("userId", title, description, "dueDate", time, priority, status, category, "reminderEnabled", "order")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9,
               COALESCE($10::int, (SELECT COALESCE(MAX("order") + 1, 0) FROM tasks WHERE "userId" = $1)))
       RETURNING *`,
      [
        userId,
        title,
        description || '',
        toDateOnly(dueDate),
        time || '09:00',
        priority || 'medium',
        status || 'pending',
        category || 'general',
        reminderEnabled !== false,
        Number.isInteger(order) ? order : null
      ]
    );
    
    return this._parseTask(result.rows[0]);
  }

  static async findById(id) {
    const result = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
    if (result.rows.length) {
      return this._parseTask(result.rows[0]);
    }
    return null;
  }

  static async findAll(userId, options = {}) {
    let query = 'SELECT * FROM tasks WHERE "userId" = $1';
    const params = [userId];
    let paramIndex = 2;

    if (options.status) {
      query += ` AND status = $${paramIndex}`;
      params.push(options.status);
      paramIndex++;
    }

    if (options.priority) {
      query += ` AND priority = $${paramIndex}`;
      params.push(options.priority);
      paramIndex++;
    }

    if (options.category) {
      query += ` AND category = $${paramIndex}`;
      params.push(options.category);
      paramIndex++;
    }

    if (options.search) {
      query += ` AND title ILIKE $${paramIndex}`;
      params.push(`%${escapeLike(options.search)}%`);
      paramIndex++;
    }

    query += ' ORDER BY "dueDate" ASC, time ASC, "order" ASC';

    query += ` LIMIT $${paramIndex}`;
    params.push(clampLimit(options.limit, MAX_LIMIT));

    const result = await pool.query(query, params);
    return result.rows.map(t => this._parseTask(t));
  }

  static findByUserId(userId) {
    return this.findAll(userId);
  }

  static async getTodayTasks(userId) {
    const result = await pool.query(
      `SELECT * FROM tasks
       WHERE "userId" = $1 AND "dueDate" = $2::date
       ORDER BY time ASC, "order" ASC`,
      [userId, todayString()]
    );
    
    return result.rows.map(t => this._parseTask(t));
  }

  // Pending tasks due after today; when `days` is given, only those due within that many days
  static async getUpcomingTasks(userId, days) {
    const window = Number.isFinite(days) && days > 0 ? Math.min(days, 3660) : null;
    const result = await pool.query(
      `SELECT * FROM tasks
       WHERE "userId" = $1 AND "dueDate" > $2::date AND status = 'pending'
         AND ($3::int IS NULL OR "dueDate" <= $2::date + $3::int)
       ORDER BY "dueDate" ASC, time ASC
       LIMIT ${MAX_LIMIT}`,
      [userId, todayString(), window]
    );
    
    return result.rows.map(t => this._parseTask(t));
  }

  static async getCompletedTasks(userId, limit = 50) {
    const result = await pool.query(
      `SELECT * FROM tasks 
       WHERE "userId" = $1 AND status = 'completed'
       ORDER BY "completedAt" DESC NULLS LAST
       LIMIT $2`,
      [userId, clampLimit(limit, 50)]
    );
    
    return result.rows.map(t => this._parseTask(t));
  }

  static async getCalendarTasks(userId, startDate, endDate) {
    const result = await pool.query(
      `SELECT * FROM tasks 
       WHERE "userId" = $1 AND "dueDate" BETWEEN $2::date AND $3::date
       ORDER BY "dueDate" ASC, time ASC`,
      [userId, toDateOnly(startDate), toDateOnly(endDate)]
    );
    
    return result.rows.map(t => this._parseTask(t));
  }

  static async getStats(userId) {
    const today = new Date().toISOString().split('T')[0];
    
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    const startOfWeekStr = startOfWeek.toISOString().split('T')[0];
    
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    const endOfWeekStr = endOfWeek.toISOString().split('T')[0];

    // All counters in a single pass over the user's tasks
    const { rows } = await pool.query(
      `SELECT
         COUNT(*)                                                              AS total,
         COUNT(*) FILTER (WHERE status = 'completed')                          AS completed,
         COUNT(*) FILTER (WHERE status = 'pending')                            AS pending,
         COUNT(*) FILTER (WHERE "dueDate" = $2::date)                          AS today_total,
         COUNT(*) FILTER (WHERE "dueDate" = $2::date AND status = 'completed') AS today_completed,
         COUNT(*) FILTER (WHERE status = 'completed'
                            AND "completedAt" >= $3::date
                            AND "completedAt" < $4::date + 1)                  AS week_completed,
         COUNT(*) FILTER (WHERE priority = 'high' AND status = 'pending')      AS high,
         COUNT(*) FILTER (WHERE priority = 'medium' AND status = 'pending')    AS medium,
         COUNT(*) FILTER (WHERE priority = 'low' AND status = 'pending')       AS low
       FROM tasks WHERE "userId" = $1`,
      [userId, today, startOfWeekStr, endOfWeekStr]
    );
    const c = rows[0];

    const totalTasks = parseInt(c.total);
    const completedTasks = parseInt(c.completed);
    const pendingTasks = parseInt(c.pending);
    const todayTasks = parseInt(c.today_total);
    const todayCompleted = parseInt(c.today_completed);
    const weekCompleted = parseInt(c.week_completed);
    const highPriority = parseInt(c.high);
    const mediumPriority = parseInt(c.medium);
    const lowPriority = parseInt(c.low);

    return {
      total: totalTasks,
      completed: completedTasks,
      pending: pendingTasks,
      today: {
        total: todayTasks,
        completed: todayCompleted,
        pending: todayTasks - todayCompleted
      },
      week: {
        completed: weekCompleted
      },
      priority: {
        high: highPriority,
        medium: mediumPriority,
        low: lowPriority
      },
      completionRate: totalTasks > 0
        ? Math.round((completedTasks / totalTasks) * 100)
        : 0
    };
  }

  // Per-day counts for the last 7 days (UTC dates), oldest first:
  // tasks completed that day and tasks due that day.
  static async getLast7DaysActivity(userId) {
    const { rows } = await pool.query(
      `SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
              COUNT(t.id) FILTER (WHERE t.status = 'completed'
                                    AND (t."completedAt" AT TIME ZONE 'UTC')::date = d.day) AS completed,
              COUNT(t.id) FILTER (WHERE t."dueDate" = d.day)                             AS total
       FROM (SELECT generate_series($2::date - 6, $2::date, interval '1 day')::date AS day) AS d
       LEFT JOIN tasks t
         ON t."userId" = $1
        AND (t."dueDate" = d.day OR (t."completedAt" AT TIME ZONE 'UTC')::date = d.day)
       GROUP BY d.day
       ORDER BY d.day`,
      [userId, todayString()]
    );

    return rows.map((r) => ({
      date: r.date,
      day: new Date(`${r.date}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
      completed: parseInt(r.completed),
      total: parseInt(r.total),
    }));
  }

  static async update(id, updateData) {
    const allowedFields = ['title', 'description', 'dueDate', 'time', 'priority', 'status', 'category', 'reminderEnabled', 'reminderSent', 'order', 'completedAt'];
    const updates = [];
    const values = [];
    let valueIndex = 1;

    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        updates.push(`"${field}" = $${valueIndex}`);
        if (field === 'reminderEnabled' || field === 'reminderSent') {
          values.push(!!updateData[field]);
        } else if (field === 'dueDate') {
          values.push(toDateOnly(updateData[field]));
        } else {
          values.push(updateData[field]);
        }
        valueIndex++;
      }
    }

    if (updates.length === 0) return this.findById(id);

    updates.push(`"updatedAt" = CURRENT_TIMESTAMP`);
    values.push(id);

    const result = await pool.query(
      `UPDATE tasks SET ${updates.join(', ')} WHERE id = $${valueIndex} RETURNING *`,
      values
    );
    
    return this._parseTask(result.rows[0]);
  }

  static async toggleComplete(id) {
    const task = await this.findById(id);
    if (!task) return null;
    
    if (task.status === 'completed') {
      return this.update(id, {
        status: 'pending',
        completedAt: null
      });
    } else {
      return this.update(id, {
        status: 'completed',
        completedAt: new Date().toISOString()
      });
    }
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
    const result = await pool.query('DELETE FROM tasks WHERE id = ANY($1::int[]) AND "userId" = $2', [
      ids,
      userId,
    ]);
    return result.rowCount;
  }

  // Update "order" for many tasks in one query; rows not owned by userId are ignored
  static async reorderForUser(userId, taskOrders) {
    const ids = taskOrders.map(t => parseInt(t.id, 10));
    const orders = taskOrders.map(t => parseInt(t.order, 10) || 0);
    if (ids.some(Number.isNaN)) return 0;

    const result = await pool.query(
      `UPDATE tasks AS t
       SET "order" = v.ord, "updatedAt" = CURRENT_TIMESTAMP
       FROM unnest($1::int[], $2::int[]) AS v(id, ord)
       WHERE t.id = v.id AND t."userId" = $3`,
      [ids, orders, userId]
    );
    return result.rowCount;
  }

  static async getTasksNeedingReminders() {
    // Includes the owner's details so the reminder job needs no per-task user lookup
    const result = await pool.query(
      `SELECT t.*, u.email AS "userEmail", u.name AS "userName",
              u.settings AS "userSettings", u.status AS "userStatus"
       FROM tasks t
       JOIN users u ON t."userId" = u.id
       WHERE t."reminderEnabled"
       AND NOT t."reminderSent"
       AND t.status = 'pending'
       AND t."dueDate" = $1::date`,
      [todayString()]
    );

    return result.rows.map(t => this._parseTask(t));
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
    const parsed = { ...task };
    parsed._id = parsed.id;
    parsed.reminderEnabled = !!parsed.reminderEnabled;
    parsed.reminderSent = !!parsed.reminderSent;
    parsed.order = parseInt(parsed.order) || 0;
    return parsed;
  }
}

module.exports = Task;