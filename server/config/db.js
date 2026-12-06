const { Pool, types } = require('pg');
const { runMigrations } = require('./migrate');

// Return DATE columns as plain 'YYYY-MM-DD' strings instead of JS Dates
// (avoids timezone shifts; the API has always returned date strings).
types.setTypeParser(1082, (value) => value);

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set. Add your PostgreSQL connection string to server/.env');
}

const rawSslMode = connectionString
  ? new URL(connectionString).searchParams.get('sslmode')
  : undefined;

// node-postgres throws when SSL is configured in BOTH the connection string
// and the `ssl` option. Strip the query params and control SSL here instead.
const cleanConnectionString = connectionString
  ? (() => {
      const url = new URL(connectionString);
      url.searchParams.delete('sslmode');
      url.searchParams.delete('channel_binding');
      return url.toString();
    })()
  : undefined;

const sslDisabled = rawSslMode && ['disable', 'false', '0'].includes(rawSslMode.trim().toLowerCase());
const requireSsl = rawSslMode && !sslDisabled;
const ssl = sslDisabled
  ? false
  : process.env.NODE_ENV === 'production' || requireSsl
  ? { rejectUnauthorized: false }
  : false;

const pool = new Pool({
  connectionString: cleanConnectionString,
  ssl,
});

// Run pending schema migrations (see /migrations). Kept under this name because
// server.js and the tests call it on startup.
const initializeDatabase = async () => {
  try {
    const applied = await runMigrations(pool, { log: process.env.NODE_ENV === 'test' ? () => {} : console.log });
    if (process.env.NODE_ENV !== 'test') {
      console.log(`✅ PostgreSQL Database initialized${applied.length ? ` (${applied.length} migration(s) applied)` : ''}`);
    }
  } catch (error) {
    console.error('❌ Database initialization error:', error.message);
    throw error;
  }
};

module.exports = { pool, initializeDatabase };