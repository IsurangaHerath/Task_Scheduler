const { app, pool, request, resetDatabase, createUser, auth } = require('./helpers');
const Task = require('../models/Task');
const { dateInZone, addDays } = require('../utils/time');

beforeAll(resetDatabase);
afterAll(() => pool.end());

const createTask = async (token, body = {}) => {
  const res = await request(app)
    .post('/api/tasks')
    .set(auth(token))
    .send({ title: 'Task', dueDate: '2030-01-07', ...body });
  expect(res.status).toBe(201);
  return res.body.data.task;
};

describe('time zones', () => {
  it('stores the time zone at registration and rejects unknown zones', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Tz', email: 'tz@test.com', password: 'Passw0rd!', timezone: 'Asia/Colombo' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.timezone).toBe('Asia/Colombo');

    const bad = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Tz2', email: 'tz2@test.com', password: 'Passw0rd!', timezone: 'Mars/Base' });
    expect(bad.status).toBe(400);
  });

  it('updates the time zone from the profile', async () => {
    const { token } = await createUser();
    const res = await request(app).put('/api/auth/profile').set(auth(token)).send({ timezone: 'Europe/London' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.timezone).toBe('Europe/London');
  });

  it("uses the user's local date for Today's tasks", async () => {
    // Pick the zone whose local date differs from UTC right now, if any
    const zones = ['Pacific/Kiritimati', 'Pacific/Pago_Pago'];
    const zone = zones.find((z) => dateInZone(z) !== dateInZone('UTC')) || 'Pacific/Kiritimati';
    const { token } = await createUser();
    await request(app).put('/api/auth/profile').set(auth(token)).send({ timezone: zone });

    await createTask(token, { title: 'local today', dueDate: dateInZone(zone) });
    const res = await request(app).get('/api/tasks/today').set(auth(token));
    expect(res.body.data.tasks.map((t) => t.title)).toEqual(['local today']);
  });
});

describe('tags', () => {
  it('normalises tags, filters by tag and lists tag counts', async () => {
    const { token } = await createUser();
    const t = await createTask(token, { title: 'A', tags: ['#Home', 'home', ' Errands '] });
    expect(t.tags).toEqual(['home', 'errands']);
    await createTask(token, { title: 'B', tags: ['work'] });
    await createTask(token, { title: 'C', tags: ['home'] });

    const filtered = await request(app).get('/api/tasks?tag=home').set(auth(token));
    expect(filtered.body.data.tasks.map((x) => x.title).sort()).toEqual(['A', 'C']);

    const tags = await request(app).get('/api/tasks/tags').set(auth(token));
    expect(tags.body.data.tags[0]).toEqual({ tag: 'home', count: 2 });
  });

  it('validates tag input', async () => {
    const { token } = await createUser();
    const res = await request(app)
      .post('/api/tasks')
      .set(auth(token))
      .send({ title: 'x', dueDate: '2030-01-01', tags: 'not-an-array' });
    expect(res.status).toBe(400);
  });
});

describe('subtasks', () => {
  it('creates, toggles, edits and removes checklist items', async () => {
    const { token } = await createUser();
    const task = await createTask(token, { subtasks: [{ title: 'Step 1' }, { title: 'Step 2' }, { title: '  ' }] });
    expect(task.subtasks.map((s) => s.title)).toEqual(['Step 1', 'Step 2']);
    expect(task.subtasks.every((s) => s.done === false)).toBe(true);

    const [s1, s2] = task.subtasks;
    const toggled = await request(app)
      .patch(`/api/tasks/${task.id}/subtasks/${s1.id}`)
      .set(auth(token))
      .send({ done: true });
    expect(toggled.status).toBe(200);
    expect(toggled.body.data.task.subtasks[0].done).toBe(true);

    // Replace: keep s2 (renamed), drop s1, add a new one
    const upd = await request(app)
      .put(`/api/tasks/${task.id}`)
      .set(auth(token))
      .send({ subtasks: [{ id: s2.id, title: 'Step 2 (renamed)', done: true }, { title: 'Step 3' }] });
    expect(upd.body.data.task.subtasks).toEqual([
      { id: s2.id, title: 'Step 2 (renamed)', done: true },
      { id: expect.any(Number), title: 'Step 3', done: false },
    ]);
  });

  it("cannot toggle another user's subtask", async () => {
    const owner = await createUser();
    const other = await createUser();
    const task = await createTask(owner.token, { subtasks: [{ title: 'Private' }] });
    const res = await request(app)
      .patch(`/api/tasks/${task.id}/subtasks/${task.subtasks[0].id}`)
      .set(auth(other.token))
      .send({ done: true });
    expect(res.status).toBe(404);
  });
});

describe('recurring tasks', () => {
  it('creates the next occurrence once when completed, copying details and resetting the checklist', async () => {
    const { token } = await createUser();
    const task = await createTask(token, {
      title: 'Weekly review',
      dueDate: '2030-01-07', // Monday
      time: '16:00',
      priority: 'high',
      tags: ['work'],
      recurrence: { freq: 'weekly', days: [1, 4] },
      subtasks: [{ title: 'Inbox zero' }],
    });
    expect(task.recurrence).toEqual({ freq: 'weekly', interval: 1, days: [1, 4] });

    await request(app).patch(`/api/tasks/${task.id}/subtasks/${task.subtasks[0].id}`).set(auth(token)).send({ done: true });

    const done = await request(app).patch(`/api/tasks/${task.id}/complete`).set(auth(token));
    expect(done.status).toBe(200);
    const next = done.body.data.nextTask;
    expect(next).toMatchObject({
      title: 'Weekly review',
      dueDate: '2030-01-10', // Thursday
      time: '16:00',
      priority: 'high',
      tags: ['work'],
      status: 'pending',
      recurrence: { freq: 'weekly', interval: 1, days: [1, 4] },
    });
    expect(next.subtasks).toEqual([{ id: expect.any(Number), title: 'Inbox zero', done: false }]);
    expect(done.body.data.task.spawnedNextId).toBe(next.id);

    // Un-completing and completing again must not create a duplicate
    await request(app).patch(`/api/tasks/${task.id}/complete`).set(auth(token));
    const again = await request(app).patch(`/api/tasks/${task.id}/complete`).set(auth(token));
    expect(again.body.data.nextTask).toBeNull();
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM tasks WHERE title = $1', ['Weekly review']);
    expect(rows[0].n).toBe(2);
  });

  it('also schedules the next occurrence when completed via update', async () => {
    const { token } = await createUser();
    const task = await createTask(token, { dueDate: '2030-01-31', recurrence: { freq: 'monthly' } });
    const res = await request(app).put(`/api/tasks/${task.id}`).set(auth(token)).send({ status: 'completed' });
    expect(res.body.data.nextTask.dueDate).toBe('2030-02-28');
  });

  it('stops at the end date and rejects invalid rules', async () => {
    const { token } = await createUser();
    const last = await createTask(token, { dueDate: '2030-01-07', recurrence: { freq: 'daily', until: '2030-01-07' } });
    const res = await request(app).patch(`/api/tasks/${last.id}/complete`).set(auth(token));
    expect(res.body.data.nextTask).toBeNull();

    const bad = await request(app)
      .post('/api/tasks')
      .set(auth(token))
      .send({ title: 'x', dueDate: '2030-01-01', recurrence: { freq: 'hourly' } });
    expect(bad.status).toBe(400);
    expect(bad.body.message).toMatch(/daily, weekly or monthly/);
  });

  it('can stop repeating', async () => {
    const { token } = await createUser();
    const task = await createTask(token, { recurrence: { freq: 'daily' } });
    const upd = await request(app).put(`/api/tasks/${task.id}`).set(auth(token)).send({ recurrence: null });
    expect(upd.body.data.task.recurrence).toBeNull();
  });
});

describe('board reordering', () => {
  it('moves a task to another priority column', async () => {
    const { token } = await createUser();
    const task = await createTask(token, { priority: 'low' });
    const res = await request(app)
      .put('/api/tasks/reorder')
      .set(auth(token))
      .send({ taskOrders: [{ id: task.id, order: 0, priority: 'high' }] });
    expect(res.status).toBe(200);
    expect((await Task.findById(task.id)).priority).toBe('high');
  });
});

describe('focus sessions', () => {
  it('records sessions and reports stats', async () => {
    const { token } = await createUser();
    const task = await createTask(token, { title: 'Deep work' });
    const now = new Date();

    for (const minutes of [25, 25]) {
      const res = await request(app)
        .post('/api/focus/sessions')
        .set(auth(token))
        .send({ taskId: task.id, durationMinutes: minutes, startedAt: new Date(now - minutes * 60000).toISOString() });
      expect(res.status).toBe(201);
    }
    await request(app)
      .post('/api/focus/sessions')
      .set(auth(token))
      .send({ durationMinutes: 10, startedAt: new Date(now - 600000).toISOString() });

    const stats = await request(app).get('/api/focus/stats').set(auth(token));
    expect(stats.status).toBe(200);
    const s = stats.body.data.stats;
    expect(s.todayMinutes).toBe(60);
    expect(s.todaySessions).toBe(3);
    expect(s.weekMinutes).toBe(60);
    expect(s.days).toHaveLength(7);
    expect(s.topTasks[0]).toMatchObject({ title: 'Deep work', minutes: 50 });
  });

  it("rejects bad input and other users' tasks", async () => {
    const owner = await createUser();
    const other = await createUser();
    const task = await createTask(owner.token);
    const startedAt = new Date().toISOString();

    const foreign = await request(app)
      .post('/api/focus/sessions')
      .set(auth(other.token))
      .send({ taskId: task.id, durationMinutes: 25, startedAt });
    expect(foreign.status).toBe(404);

    const tooLong = await request(app)
      .post('/api/focus/sessions')
      .set(auth(owner.token))
      .send({ durationMinutes: 500, startedAt });
    expect(tooLong.status).toBe(400);

    const future = await request(app)
      .post('/api/focus/sessions')
      .set(auth(owner.token))
      .send({ durationMinutes: 25, startedAt: new Date(Date.now() + 3600000).toISOString() });
    expect(future.status).toBe(400);
  });
});

describe('time-zone-aware reminders', () => {
  it("lists reminder candidates with the owner's time zone", async () => {
    const { token } = await createUser();
    await request(app).put('/api/auth/profile').set(auth(token)).send({ timezone: 'Asia/Colombo' });
    const task = await createTask(token, { dueDate: addDays(dateInZone('UTC'), 1), time: '08:00' });
    const found = (await Task.getTasksNeedingReminders()).find((t) => t.id === task.id);
    expect(found.userTimezone).toBe('Asia/Colombo');
  });
});
