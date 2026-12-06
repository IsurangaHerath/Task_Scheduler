// Upgrading a database created by the pre-migration code (TEXT dates, 0/1 integer flags,
// lowercase reminder columns) must convert data without loss.
const { Client, Pool } = require('pg');
const { runMigrations, listMigrations } = require('../config/migrate');

const baseUrl = new URL(process.env.DATABASE_URL);
const LEGACY_DB = `${baseUrl.pathname.slice(1)}_legacy`;

const adminUrl = () => {
  const u = new URL(process.env.DATABASE_URL);
  u.pathname = '/postgres';
  u.searchParams.delete('sslmode');
  return u.toString();
};

const legacyUrl = () => {
  const u = new URL(process.env.DATABASE_URL);
  u.pathname = `/${LEGACY_DB}`;
  u.searchParams.delete('sslmode');
  return u.toString();
};

// Schema exactly as the original app created it (before any fixes)
const LEGACY_SCHEMA = `
  CREATE TABLE users (
    id SERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL,
    avatar TEXT, role TEXT DEFAULT 'user', status TEXT DEFAULT 'active',
    settings JSONB DEFAULT '{"notifications":{"email":true,"browser":true},"theme":"light","reminderTime":15}',
    "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE tasks (
    id SERIAL PRIMARY KEY, "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL, description TEXT DEFAULT '', "dueDate" TEXT NOT NULL, time TEXT DEFAULT '09:00',
    priority TEXT DEFAULT 'medium', status TEXT DEFAULT 'pending', category TEXT DEFAULT 'general',
    reminderEnabled INTEGER DEFAULT 1, reminderSent INTEGER DEFAULT 0, "order" INTEGER DEFAULT 0,
    "completedAt" TEXT, "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX idx_tasks_user_due ON tasks("userId", "dueDate");
  CREATE TABLE password_reset_tokens (
    id SERIAL PRIMARY KEY, "user_id" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token TEXT NOT NULL, "expires_at" TIMESTAMP NOT NULL, used INTEGER DEFAULT 0,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE weekly_tasks (
    id SERIAL PRIMARY KEY, "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL,
    "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE weekly_task_completions (
    id SERIAL PRIMARY KEY, "weeklyTaskId" INTEGER NOT NULL REFERENCES weekly_tasks(id) ON DELETE CASCADE,
    "dayOfWeek" INTEGER NOT NULL, "weekStartDate" TEXT NOT NULL, completed INTEGER DEFAULT 0,
    "completedAt" TEXT, "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE("weeklyTaskId", "dayOfWeek", "weekStartDate")
  );
`;

let pool;

beforeAll(async () => {
  const admin = new Client({ connectionString: adminUrl() });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS "${LEGACY_DB}"`);
  await admin.query(`CREATE DATABASE "${LEGACY_DB}"`);
  await admin.end();

  pool = new Pool({ connectionString: legacyUrl() });
  await pool.query(LEGACY_SCHEMA);
  await pool.query(`
    INSERT INTO users (id, name, email, password, "createdAt") VALUES (1, 'Old', 'old@test.com', 'x', '2025-01-02 03:04:05');
    INSERT INTO tasks (id, "userId", title, "dueDate", reminderEnabled, reminderSent, status, "completedAt", "createdAt") VALUES
      (1, 1, 'iso due',   '2026-12-07T00:00:00.000Z', 1, 0, 'completed', '2026-12-06T10:30:00.000Z', '2025-05-05 10:00:00'),
      (2, 1, 'plain due', '2026-12-08',               0, 1, 'pending',   NULL,                       '2025-05-05 10:00:00'),
      (3, 1, 'bad due',   'not-a-date',               1, 1, 'pending',   '',                         '2025-05-05 10:00:00'),
      (4, 1, 'bad done',  '2026-12-09',               1, 0, 'completed', 'garbage',                  '2025-05-05 10:00:00');
    INSERT INTO password_reset_tokens (user_id, token, expires_at, used) VALUES (1, 'h', '2030-01-01 00:00:00', 1);
    INSERT INTO weekly_tasks (id, "userId", name) VALUES (1, 1, 'Gym');
    INSERT INTO weekly_task_completions ("weeklyTaskId", "dayOfWeek", "weekStartDate", completed, "completedAt")
      VALUES (1, 1, '2026-11-30', 1, '2026-11-30T07:00:00.000Z'), (1, 2, '2026-11-30', 0, NULL);
    -- explicit ids above don't advance the sequences
    SELECT setval('users_id_seq', 100), setval('tasks_id_seq', 100), setval('weekly_tasks_id_seq', 100);
  `);
});

afterAll(async () => {
  await pool?.end();
  const admin = new Client({ connectionString: adminUrl() });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS "${LEGACY_DB}"`);
  await admin.end();
});

const columnType = async (table, column) => {
  const { rows } = await pool.query(
    'SELECT data_type FROM information_schema.columns WHERE table_name = $1 AND column_name = $2',
    [table, column]
  );
  return rows[0]?.data_type;
};

describe('migrating a legacy database', () => {
  it('applies all migrations once and records them', async () => {
    const applied = await runMigrations(pool, { log: () => {} });
    expect(applied).toEqual(listMigrations());

    const again = await runMigrations(pool, { log: () => {} });
    expect(again).toEqual([]);
  });

  it('converts column types', async () => {
    expect(await columnType('tasks', 'dueDate')).toBe('date');
    expect(await columnType('tasks', 'completedAt')).toBe('timestamp with time zone');
    expect(await columnType('tasks', 'reminderEnabled')).toBe('boolean');
    expect(await columnType('tasks', 'reminderSent')).toBe('boolean');
    expect(await columnType('tasks', 'createdAt')).toBe('timestamp with time zone');
    expect(await columnType('users', 'tokenVersion')).toBe('integer');
    expect(await columnType('password_reset_tokens', 'used')).toBe('boolean');
    expect(await columnType('password_reset_tokens', 'expires_at')).toBe('timestamp with time zone');
    expect(await columnType('weekly_task_completions', 'weekStartDate')).toBe('date');
    expect(await columnType('weekly_task_completions', 'completed')).toBe('boolean');
  });

  it('preserves task data, falling back safely for bad legacy values', async () => {
    const { rows } = await pool.query(
      `SELECT id, to_char("dueDate", 'YYYY-MM-DD') AS due, "completedAt", "reminderEnabled", "reminderSent"
       FROM tasks ORDER BY id`
    );
    expect(rows[0]).toMatchObject({ due: '2026-12-07', reminderEnabled: true, reminderSent: false });
    expect(rows[0].completedAt.toISOString()).toBe('2026-12-06T10:30:00.000Z');
    expect(rows[1]).toMatchObject({ due: '2026-12-08', reminderEnabled: false, reminderSent: true, completedAt: null });
    // Unparseable due date falls back to the creation date; empty completedAt becomes NULL
    expect(rows[2]).toMatchObject({ due: '2025-05-05', completedAt: null });
    expect(rows[3]).toMatchObject({ due: '2026-12-09', completedAt: null });
  });

  it('treats old timestamps as UTC', async () => {
    const { rows } = await pool.query('SELECT "createdAt" FROM users WHERE id = 1');
    expect(rows[0].createdAt.toISOString()).toBe('2025-01-02T03:04:05.000Z');
  });

  it('converts weekly tracker and reset token flags', async () => {
    const { rows } = await pool.query(
      `SELECT "dayOfWeek", completed, to_char("weekStartDate", 'YYYY-MM-DD') AS week
       FROM weekly_task_completions ORDER BY "dayOfWeek"`
    );
    expect(rows).toEqual([
      { dayOfWeek: 1, completed: true, week: '2026-11-30' },
      { dayOfWeek: 2, completed: false, week: '2026-11-30' },
    ]);

    const { rows: tokens } = await pool.query('SELECT used FROM password_reset_tokens');
    expect(tokens[0].used).toBe(true);
  });

  it('new rows get the right defaults', async () => {
    const { rows } = await pool.query(
      `INSERT INTO tasks ("userId", title, "dueDate") VALUES (1, 'new', '2027-01-01')
       RETURNING "reminderEnabled", "reminderSent"`
    );
    expect(rows[0]).toEqual({ reminderEnabled: true, reminderSent: false });
  });
});
