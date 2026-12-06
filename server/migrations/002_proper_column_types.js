// Convert columns inherited from the old SQLite schema to proper PostgreSQL types:
//   - dates stored as TEXT  -> DATE / TIMESTAMPTZ
//   - 0/1 INTEGER flags     -> BOOLEAN
//   - TIMESTAMP (no zone)   -> TIMESTAMPTZ (existing values are treated as UTC)
// Unparseable legacy values fall back safely instead of failing the migration.

const ISO_DATE = `'^\\d{4}-\\d{2}-\\d{2}'`;

// TEXT holding 'YYYY-MM-DD' or a full ISO timestamp -> TIMESTAMPTZ (NULL if not a date)
const textToTimestamptz = (col) =>
  `CASE WHEN ${col} ~ ${ISO_DATE} THEN ${col}::timestamptz ELSE NULL END`;

const toTimestamptz = async (client, table, col) => {
  await client.query(`
    ALTER TABLE ${table}
      ALTER COLUMN ${col} TYPE TIMESTAMPTZ USING ${col} AT TIME ZONE 'UTC',
      ALTER COLUMN ${col} SET DEFAULT CURRENT_TIMESTAMP
  `);
};

const intToBool = async (client, table, col, defaultValue) => {
  await client.query(`
    ALTER TABLE ${table}
      ALTER COLUMN ${col} DROP DEFAULT,
      ALTER COLUMN ${col} TYPE BOOLEAN USING (COALESCE(${col}, 0) <> 0),
      ALTER COLUMN ${col} SET DEFAULT ${defaultValue},
      ALTER COLUMN ${col} SET NOT NULL
  `);
};

exports.up = async (client) => {
  // ---- tasks ----
  // The client sends due dates as UTC midnight ISO strings ("2026-12-07T00:00:00.000Z") or
  // plain "2026-12-07", so the first 10 characters are the calendar date.
  await client.query(`
    ALTER TABLE tasks
      ALTER COLUMN "dueDate" TYPE DATE USING (
        CASE WHEN "dueDate" ~ ${ISO_DATE} THEN substring("dueDate" from 1 for 10)::date
             ELSE "createdAt"::date END
      )
  `);
  await client.query(`
    ALTER TABLE tasks
      ALTER COLUMN "completedAt" TYPE TIMESTAMPTZ USING (${textToTimestamptz('"completedAt"')})
  `);
  await intToBool(client, 'tasks', '"reminderEnabled"', 'true');
  await intToBool(client, 'tasks', '"reminderSent"', 'false');
  await toTimestamptz(client, 'tasks', '"createdAt"');
  await toTimestamptz(client, 'tasks', '"updatedAt"');

  // Fast lookup for the reminder job (runs every minute)
  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_tasks_reminder_due ON tasks("dueDate")
      WHERE "reminderEnabled" AND NOT "reminderSent" AND status = 'pending'
  `);

  // ---- users ----
  await toTimestamptz(client, 'users', '"createdAt"');
  await toTimestamptz(client, 'users', '"updatedAt"');

  // ---- password_reset_tokens ----
  await intToBool(client, 'password_reset_tokens', 'used', 'false');
  await client.query(`
    ALTER TABLE password_reset_tokens
      ALTER COLUMN expires_at TYPE TIMESTAMPTZ USING expires_at AT TIME ZONE 'UTC'
  `);
  await toTimestamptz(client, 'password_reset_tokens', 'created_at');

  // ---- weekly tracker ----
  await toTimestamptz(client, 'weekly_tasks', '"createdAt"');
  await toTimestamptz(client, 'weekly_tasks', '"updatedAt"');

  await client.query(`
    ALTER TABLE weekly_task_completions
      ALTER COLUMN "weekStartDate" TYPE DATE USING substring("weekStartDate" from 1 for 10)::date,
      ALTER COLUMN "completedAt" TYPE TIMESTAMPTZ USING (${textToTimestamptz('"completedAt"')})
  `);
  await intToBool(client, 'weekly_task_completions', 'completed', 'false');
  await toTimestamptz(client, 'weekly_task_completions', '"createdAt"');
};
