const { app, pool, request, resetDatabase, createUser, auth } = require('./helpers');

beforeAll(resetDatabase);
afterAll(() => pool.end());

const createTask = async (token, body = {}) => {
  const res = await request(app)
    .post('/api/tasks')
    .set(auth(token))
    .send({ title: 'Test task', dueDate: '2030-01-15', ...body });
  expect(res.status).toBe(201);
  return res.body.data.task;
};

describe('tasks', () => {
  it('creates, reads, updates and deletes a task', async () => {
    const { token } = await createUser();
    const task = await createTask(token, { priority: 'high' });
    expect(task.title).toBe('Test task');
    expect(task.reminderEnabled).toBe(true);

    const got = await request(app).get(`/api/tasks/${task.id}`).set(auth(token));
    expect(got.status).toBe(200);
    expect(got.body.data.task.priority).toBe('high');

    const upd = await request(app).put(`/api/tasks/${task.id}`).set(auth(token)).send({ title: 'Renamed' });
    expect(upd.status).toBe(200);
    expect(upd.body.data.task.title).toBe('Renamed');

    const del = await request(app).delete(`/api/tasks/${task.id}`).set(auth(token));
    expect(del.status).toBe(200);
    expect((await request(app).get(`/api/tasks/${task.id}`).set(auth(token))).status).toBe(404);
  });

  it('persists reminderEnabled updates (regression: column case bug)', async () => {
    const { token } = await createUser();
    const task = await createTask(token);

    const upd = await request(app).put(`/api/tasks/${task.id}`).set(auth(token)).send({ reminderEnabled: false });
    expect(upd.status).toBe(200);

    const got = await request(app).get(`/api/tasks/${task.id}`).set(auth(token));
    expect(got.body.data.task.reminderEnabled).toBe(false);
  });

  it('toggles completion', async () => {
    const { token } = await createUser();
    const task = await createTask(token);
    const res = await request(app).patch(`/api/tasks/${task.id}/complete`).set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.task.status).toBe('completed');
  });

  it("does not let a user read, modify or delete another user's task", async () => {
    const owner = await createUser();
    const other = await createUser();
    const task = await createTask(owner.token);

    expect((await request(app).get(`/api/tasks/${task.id}`).set(auth(other.token))).status).toBe(404);
    const upd = await request(app).put(`/api/tasks/${task.id}`).set(auth(other.token)).send({ title: 'x' });
    expect(upd.status).toBe(404);
    expect((await request(app).delete(`/api/tasks/${task.id}`).set(auth(other.token))).status).toBe(404);
  });

  it("reorder only affects the caller's own tasks (regression: IDOR)", async () => {
    const owner = await createUser();
    const attacker = await createUser();
    const victimTask = await createTask(owner.token);
    const ownTask = await createTask(attacker.token);

    const res = await request(app)
      .put('/api/tasks/reorder')
      .set(auth(attacker.token))
      .send({
        taskOrders: [
          { id: victimTask.id, order: 99 },
          { id: ownTask.id, order: 5 },
        ],
      });
    expect(res.status).toBe(200);

    const { rows } = await pool.query('SELECT id, "order" FROM tasks WHERE id = ANY($1)', [
      [victimTask.id, ownTask.id],
    ]);
    const orders = Object.fromEntries(rows.map((r) => [r.id, r.order]));
    expect(orders[victimTask.id]).toBe(0);
    expect(orders[ownTask.id]).toBe(5);
  });

  it('validates required fields on create', async () => {
    const { token } = await createUser();
    const res = await request(app).post('/api/tasks').set(auth(token)).send({ description: 'no title' });
    expect(res.status).toBe(400);
  });
});
