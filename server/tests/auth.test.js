const { app, pool, request, resetDatabase, createUser, auth } = require('./helpers');

beforeAll(resetDatabase);
afterAll(() => pool.end());

describe('health', () => {
  it('GET /api/health responds', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

describe('auth', () => {
  it('registers and returns a token without the password hash', async () => {
    const { user, token } = await createUser();
    expect(token).toEqual(expect.any(String));
    expect(user.password).toBeUndefined();
  });

  it('rejects duplicate email', async () => {
    const { email } = await createUser();
    const res = await request(app).post('/api/auth/register').send({ name: 'Dup', email, password: 'Passw0rd!' });
    expect(res.status).toBe(400);
  });

  it('logs in with valid credentials and rejects a wrong password', async () => {
    const { email, password } = await createUser();
    const ok = await request(app).post('/api/auth/login').send({ email, password });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toEqual(expect.any(String));

    const bad = await request(app).post('/api/auth/login').send({ email, password: 'wrong-pass' });
    expect(bad.status).toBe(401);
  });

  it('GET /api/auth/me requires a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('blocks login for disabled users', async () => {
    const { user, email, password } = await createUser();
    await pool.query("UPDATE users SET status = 'disabled' WHERE id = $1", [user.id]);
    const res = await request(app).post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(403);
    expect(res.body.data).toBeUndefined();
  });

  it('changing the password revokes previously issued tokens', async () => {
    const { token, password } = await createUser();
    const res = await request(app)
      .put('/api/auth/password')
      .set(auth(token))
      .send({ currentPassword: password, newPassword: 'NewPassw0rd!' });
    expect(res.status).toBe(200);
    const newToken = res.body.data.token;

    expect((await request(app).get('/api/auth/me').set(auth(token))).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(auth(newToken))).status).toBe(200);
  });
});
