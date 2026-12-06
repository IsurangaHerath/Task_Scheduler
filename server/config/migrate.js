const fs = require('fs');
const path = require('path');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');
// Arbitrary constant: serialises migration runs across concurrent app instances
const LOCK_ID = 727274001;

const listMigrations = () =>
  fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => /^\d+_.+\.js$/.test(f))
    .sort();

// Apply every migration in /migrations that has not run yet, in filename order.
// Each migration runs in its own transaction and is recorded in schema_migrations.
const runMigrations = async (pool, { log = console.log } = {}) => {
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_ID]);

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name TEXT PRIMARY KEY,
        run_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const { rows } = await client.query('SELECT name FROM schema_migrations');
    const applied = new Set(rows.map((r) => r.name));
    const pending = listMigrations().filter((name) => !applied.has(name));

    for (const name of pending) {
      const migration = require(path.join(MIGRATIONS_DIR, name));
      try {
        await client.query('BEGIN');
        await migration.up(client);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
        await client.query('COMMIT');
        log(`  ↳ migration applied: ${name}`);
      } catch (error) {
        await client.query('ROLLBACK');
        error.message = `Migration ${name} failed: ${error.message}`;
        throw error;
      }
    }

    return pending;
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_ID]).catch(() => {});
    client.release();
  }
};

module.exports = { runMigrations, listMigrations };
