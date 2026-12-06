const request = require('supertest');
const { pool, initializeDatabase } = require('../config/db');
const { createApp } = require('../app');

const app = createApp({ rateLimit: false });

const resetDatabase = async () => {
  // Safety: this wipes every table, so refuse to run against a non-test database
  const dbName = new URL(process.env.DATABASE_URL).pathname.slice(1);
  if (!/test/i.test(dbName)) {
    throw new Error(`Refusing to reset database "${dbName}": name must contain "test"`);
  }
  await initializeDatabase();
  await pool.query('TRUNCATE users, tasks, subtasks, focus_sessions, weekly_tasks, weekly_task_completions, password_reset_tokens RESTART IDENTITY CASCADE');
};

let counter = 0;
// Register a new user and return { user, token, email, password }
const createUser = async (overrides = {}) => {
  counter += 1;
  const email = overrides.email || `user${counter}_${Date.now()}@test.com`;
  const password = overrides.password || 'Passw0rd!';
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: overrides.name || `User ${counter}`, email, password });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { user: res.body.data.user, token: res.body.data.token, email, password };
};

const createAdmin = async () => {
  const u = await createUser({ name: 'Admin' });
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [u.user.id]);
  return u;
};

const auth = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = { app, pool, request, resetDatabase, createUser, createAdmin, auth };
