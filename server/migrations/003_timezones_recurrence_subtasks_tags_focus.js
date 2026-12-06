// Phase 6 features:
//  - users.timezone: IANA zone used for "today" and reminder times (NULL = UTC)
//  - tasks.recurrence: repeat rule (JSON); tasks."spawnedNextId": next occurrence already created
//  - tasks.tags: free-form labels
//  - subtasks: checklist items belonging to a task
//  - focus_sessions: completed pomodoro/focus sessions
exports.up = async (client) => {
  await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS timezone TEXT`);

  await client.query(`
    ALTER TABLE tasks
      ADD COLUMN IF NOT EXISTS recurrence JSONB,
      ADD COLUMN IF NOT EXISTS "spawnedNextId" INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}'
  `);
  await client.query(`CREATE INDEX IF NOT EXISTS idx_tasks_tags ON tasks USING GIN (tags)`);

  await client.query(`
    CREATE TABLE IF NOT EXISTS subtasks (
      id SERIAL PRIMARY KEY,
      "taskId" INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      done BOOLEAN NOT NULL DEFAULT false,
      position INTEGER NOT NULL DEFAULT 0,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await client.query(`CREATE INDEX IF NOT EXISTS idx_subtasks_task ON subtasks("taskId", position)`);

  await client.query(`
    CREATE TABLE IF NOT EXISTS focus_sessions (
      id SERIAL PRIMARY KEY,
      "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      "taskId" INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
      "startedAt" TIMESTAMPTZ NOT NULL,
      "durationMinutes" INTEGER NOT NULL CHECK ("durationMinutes" BETWEEN 1 AND 240),
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await client.query(`CREATE INDEX IF NOT EXISTS idx_focus_user_started ON focus_sessions("userId", "startedAt")`);
};
