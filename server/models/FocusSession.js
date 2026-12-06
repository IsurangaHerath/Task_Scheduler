const { pool } = require('../config/db');
const { dateInZone, addDays, safeTimeZone } = require('../utils/time');

class FocusSession {
  // Record a finished focus session. taskId (optional) must belong to the user.
  // Returns the session, or null if the task isn't the user's.
  static async create(userId, { taskId = null, startedAt, durationMinutes }) {
    if (taskId) {
      const owned = await pool.query('SELECT 1 FROM tasks WHERE id = $1 AND "userId" = $2', [taskId, userId]);
      if (owned.rowCount === 0) return null;
    }
    const { rows } = await pool.query(
      `INSERT INTO focus_sessions ("userId", "taskId", "startedAt", "durationMinutes")
       VALUES ($1, $2, $3, $4)
       RETURNING id, "taskId", "startedAt", "durationMinutes"`,
      [userId, taskId, startedAt, durationMinutes]
    );
    return rows[0];
  }

  // Totals for today and the last 7 days (in the user's time zone), plus the
  // tasks with the most focus time this week.
  static async getStats(userId, timeZone) {
    const tz = safeTimeZone(timeZone);
    const today = dateInZone(tz);
    const weekStart = addDays(today, -6);

    const [{ rows: totals }, { rows: days }, { rows: topTasks }] = await Promise.all([
      pool.query(
        `SELECT
           COALESCE(SUM("durationMinutes") FILTER (WHERE ("startedAt" AT TIME ZONE $2)::date = $3::date), 0)::int AS "todayMinutes",
           COUNT(*) FILTER (WHERE ("startedAt" AT TIME ZONE $2)::date = $3::date)::int                        AS "todaySessions",
           COALESCE(SUM("durationMinutes"), 0)::int                                                           AS "weekMinutes"
         FROM focus_sessions
         WHERE "userId" = $1 AND ("startedAt" AT TIME ZONE $2)::date BETWEEN $4::date AND $3::date`,
        [userId, tz, today, weekStart]
      ),
      pool.query(
        `SELECT to_char(d.day, 'YYYY-MM-DD') AS date, COALESCE(SUM(f."durationMinutes"), 0)::int AS minutes
         FROM (SELECT generate_series($3::date, $4::date, interval '1 day')::date AS day) d
         LEFT JOIN focus_sessions f
           ON f."userId" = $1 AND (f."startedAt" AT TIME ZONE $2)::date = d.day
         GROUP BY d.day ORDER BY d.day`,
        [userId, tz, weekStart, today]
      ),
      pool.query(
        `SELECT t.id, t.title, SUM(f."durationMinutes")::int AS minutes
         FROM focus_sessions f JOIN tasks t ON t.id = f."taskId"
         WHERE f."userId" = $1 AND (f."startedAt" AT TIME ZONE $2)::date BETWEEN $3::date AND $4::date
         GROUP BY t.id, t.title ORDER BY minutes DESC LIMIT 5`,
        [userId, tz, weekStart, today]
      ),
    ]);

    return { ...totals[0], days, topTasks };
  }
}

module.exports = FocusSession;
