const { app, pool, request, resetDatabase, createUser, createAdmin, auth } = require('./helpers');

beforeAll(resetDatabase);
afterAll(() => pool.end());

describe('admin', () => {
  it('rejects non-admin users', async () => {
    const { token } = await createUser();
    const res = await request(app).get('/api/admin/users').set(auth(token));
    expect(res.status).toBe(403);
  });

  it('lists users for admins', async () => {
    const admin = await createAdmin();
    const res = await request(app).get('/api/admin/users').set(auth(admin.token));
    expect(res.status).toBe(200);
  });

  it("force logout revokes the target user's tokens (regression)", async () => {
    const admin = await createAdmin();
    const target = await createUser();
    expect((await request(app).get('/api/auth/me').set(auth(target.token))).status).toBe(200);

    const res = await request(app).delete(`/api/admin/sessions/${target.user.id}`).set(auth(admin.token));
    expect(res.status).toBe(200);

    expect((await request(app).get('/api/auth/me').set(auth(target.token))).status).toBe(401);

    // Logging in again issues a working token
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: target.email, password: target.password });
    expect((await request(app).get('/api/auth/me').set(auth(login.body.data.token))).status).toBe(200);
  });

  it('force logout returns 404 for an unknown user', async () => {
    const admin = await createAdmin();
    const res = await request(app).delete('/api/admin/sessions/999999').set(auth(admin.token));
    expect(res.status).toBe(404);
  });

  it('admins cannot force logout themselves', async () => {
    const admin = await createAdmin();
    const res = await request(app).delete(`/api/admin/sessions/${admin.user.id}`).set(auth(admin.token));
    expect(res.status).toBe(400);
  });
});
