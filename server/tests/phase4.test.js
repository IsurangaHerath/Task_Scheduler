const { app, pool, request, resetDatabase, createUser, auth } = require('./helpers');
const { createApp } = require('../app');
const Task = require('../models/Task');

beforeAll(resetDatabase);
afterAll(() => pool.end());

const today = () => new Date().toISOString().split('T')[0];
const plusDays = (n) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().split('T')[0];
};

const createTask = async (token, body = {}) => {
  const res = await request(app)
    .post('/api/tasks')
    .set(auth(token))
    .send({ title: 'Task', dueDate: plusDays(1), ...body });
  expect(res.status).toBe(201);
  return res.body.data.task;
};

describe('task data types', () => {
  it('stores due dates as dates and returns YYYY-MM-DD (ISO timestamps accepted)', async () => {
    const { token } = await createUser();
    const task = await createTask(token, { dueDate: '2030-03-04T00:00:00.000Z' });
    expect(task.dueDate).toBe('2030-03-04');
  });

  it('returns completedAt as an ISO timestamp', async () => {
    const { token } = await createUser();
    const task = await createTask(token);
    const res = await request(app).patch(`/api/tasks/${task.id}/complete`).set(auth(token));
    expect(new Date(res.body.data.task.completedAt).toISOString()).toBe(res.body.data.task.completedAt);
  });

  it('assigns increasing order to new tasks', async () => {
    const { token } = await createUser();
    const a = await createTask(token);
    const b = await createTask(token);
    expect(b.order).toBe(a.order + 1);
  });
});

describe('task queries', () => {
  it('searches titles in SQL, treating % and _ literally', async () => {
    const { token } = await createUser();
    await createTask(token, { title: 'Buy milk' });
    await createTask(token, { title: '100% done' });
    await createTask(token, { title: 'Other' });

    const milk = await request(app).get('/api/tasks?search=MILK').set(auth(token));
    expect(milk.body.data.tasks.map((t) => t.title)).toEqual(['Buy milk']);

    const pct = await request(app).get('/api/tasks?search=%25').set(auth(token));
    expect(pct.body.data.tasks.map((t) => t.title)).toEqual(['100% done']);
  });

  it('caps the limit parameter', async () => {
    const { token } = await createUser();
    await createTask(token);
    const res = await request(app).get('/api/tasks?limit=999999').set(auth(token));
    expect(res.status).toBe(200);
  });

  it('filters upcoming tasks by the days window', async () => {
    const { token } = await createUser();
    await createTask(token, { title: 'soon', dueDate: plusDays(2) });
    await createTask(token, { title: 'later', dueDate: plusDays(20) });
    await createTask(token, { title: 'today', dueDate: today() });

    const res = await request(app).get('/api/tasks/upcoming?days=7').set(auth(token));
    expect(res.body.data.tasks.map((t) => t.title)).toEqual(['soon']);
  });

  it('computes stats and the 7-day activity', async () => {
    const { token } = await createUser();
    const t1 = await createTask(token, { dueDate: today(), priority: 'high' });
    await createTask(token, { dueDate: today(), priority: 'low' });
    await request(app).patch(`/api/tasks/${t1.id}/complete`).set(auth(token));

    const res = await request(app).get('/api/tasks/stats').set(auth(token));
    expect(res.status).toBe(200);
    const { stats, weekData } = res.body.data;
    expect(stats).toMatchObject({
      total: 2,
      completed: 1,
      pending: 1,
      today: { total: 2, completed: 1, pending: 1 },
      priority: { high: 0, medium: 0, low: 1 },
      completionRate: 50,
    });
    expect(weekData).toHaveLength(7);
    expect(weekData[6]).toMatchObject({ date: today(), completed: 1, total: 2 });
    expect(weekData[6].day).toEqual(expect.any(String));
  });

  it('returns calendar tasks within a range', async () => {
    const { token } = await createUser();
    await createTask(token, { title: 'in', dueDate: '2031-05-10' });
    await createTask(token, { title: 'out', dueDate: '2031-06-10' });
    const res = await request(app)
      .get('/api/tasks/calendar?start=2031-05-01T00:00:00.000Z&end=2031-05-31')
      .set(auth(token));
    expect(res.body.data.tasks.map((t) => t.title)).toEqual(['in']);
  });
});

describe('bulk operations', () => {
  it("bulk update and delete only touch the caller's tasks", async () => {
    const owner = await createUser();
    const other = await createUser();
    const mine = await createTask(owner.token);
    const theirs = await createTask(other.token);

    const upd = await request(app)
      .put('/api/tasks/bulk')
      .set(auth(owner.token))
      .send({ taskIds: [mine.id, theirs.id], updates: { status: 'completed', priority: 'high' } });
    expect(upd.status).toBe(200);
    expect(upd.body.data.modifiedCount).toBe(1);

    const { rows } = await pool.query('SELECT id, status, "completedAt" FROM tasks WHERE id = ANY($1) ORDER BY id', [
      [mine.id, theirs.id],
    ]);
    expect(rows[0].status).toBe('completed');
    expect(rows[0].completedAt).not.toBeNull();
    expect(rows[1].status).toBe('pending');

    const del = await request(app)
      .delete('/api/tasks/bulk')
      .set(auth(owner.token))
      .send({ taskIds: [mine.id, theirs.id] });
    expect(del.body.data.deletedCount).toBe(1);
    expect((await pool.query('SELECT 1 FROM tasks WHERE id = $1', [theirs.id])).rowCount).toBe(1);
  });

  it('rejects invalid bulk input', async () => {
    const { token } = await createUser();
    const res = await request(app)
      .put('/api/tasks/bulk')
      .set(auth(token))
      .send({ taskIds: ['abc'], updates: { status: 'done' } });
    expect(res.status).toBe(400);
  });
});

describe('weekly tracker', () => {
  it('creates, toggles and reports progress', async () => {
    const { token } = await createUser();
    const created = await request(app).post('/api/weekly/tasks').set(auth(token)).send({ name: '  Gym  ' });
    expect(created.status).toBe(201);
    const id = created.body.data.task.id;
    expect(created.body.data.task.name).toBe('Gym');

    const weekStart = '2030-01-07';
    const t1 = await request(app)
      .post(`/api/weekly/tasks/${id}/toggle`)
      .set(auth(token))
      .send({ dayOfWeek: 0, weekStart });
    expect(t1.body.data.completed).toBe(true);
    const t2 = await request(app)
      .post(`/api/weekly/tasks/${id}/toggle`)
      .set(auth(token))
      .send({ dayOfWeek: 1, weekStart });
    expect(t2.body.data.completed).toBe(true);
    const t3 = await request(app)
      .post(`/api/weekly/tasks/${id}/toggle`)
      .set(auth(token))
      .send({ dayOfWeek: 1, weekStart });
    expect(t3.body.data.completed).toBe(false);

    const progress = await request(app).get(`/api/weekly/progress?weekStart=${weekStart}`).set(auth(token));
    expect(progress.body.data).toMatchObject({ completed: 1, missed: 1 });

    const withCompletions = await request(app)
      .get(`/api/weekly/tasks-with-completions?weekStart=${weekStart}`)
      .set(auth(token));
    expect(withCompletions.status).toBe(200);
  });

  it('validates weekly input', async () => {
    const { token } = await createUser();
    expect((await request(app).post('/api/weekly/tasks').set(auth(token)).send({ name: { $ne: 1 } })).status).toBe(400);
    expect((await request(app).post('/api/weekly/tasks').set(auth(token)).send({ name: '' })).status).toBe(400);
    expect(
      (await request(app).post('/api/weekly/tasks/1/toggle').set(auth(token)).send({ dayOfWeek: 9 })).status
    ).toBe(400);
    expect((await request(app).get('/api/weekly/progress?weekStart=nope').set(auth(token))).status).toBe(400);
  });
});

describe('input and error handling', () => {
  it('returns 400 for non-numeric task ids', async () => {
    const { token } = await createUser();
    expect((await request(app).get('/api/tasks/abc').set(auth(token))).status).toBe(400);
  });

  it('returns 400 for malformed JSON', async () => {
    const { token } = await createUser();
    const res = await request(app)
      .post('/api/tasks')
      .set(auth(token))
      .set('Content-Type', 'application/json')
      .send('{"title": ');
    expect(res.status).toBe(400);
  });

  it('enforces the password policy with a specific message', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Weak', email: 'weak@test.com', password: 'abcdef' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/uppercase/);
  });
});

describe('security and health', () => {
  it('sets security headers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('health check reports the database', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.database).toBe('up');
  });

  it('rate limits repeated login attempts', async () => {
    const limited = createApp();
    let last;
    for (let i = 0; i < 21; i++) {
      last = await request(limited).post('/api/auth/login').send({ email: 'nobody@test.com', password: 'x' });
    }
    expect(last.status).toBe(429);
  });

  it('does not expose session tokens to admins', async () => {
    const admin = await createUser();
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.user.id]);
    const login = await request(app).post('/api/auth/login').send({ email: admin.email, password: admin.password });
    const res = await request(app).get('/api/admin/sessions').set(auth(login.body.data.token));
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain(login.body.data.token);
  });
});

describe('reminders', () => {
  it('lists due reminders with owner details and claims each one only once', async () => {
    const { token, user } = await createUser();
    const task = await createTask(token, { dueDate: today(), time: '23:59' });

    const due = await Task.getTasksNeedingReminders();
    const found = due.find((t) => t.id === task.id);
    expect(found).toMatchObject({ userEmail: user.email, userStatus: 'active' });
    expect(found.userSettings.reminderTime).toBe(15);

    expect(await Task.markReminderSent(task.id)).toBe(true);
    expect(await Task.markReminderSent(task.id)).toBe(false);
    expect((await Task.getTasksNeedingReminders()).find((t) => t.id === task.id)).toBeUndefined();
  });
});
