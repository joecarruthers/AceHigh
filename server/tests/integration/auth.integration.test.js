const { createIntegrationEnv } = require('./setup');

jest.setTimeout(60000);

describe('Authentication Flow Integration', () => {
  let env;

  beforeAll(async () => {
    env = await createIntegrationEnv();
  });

  afterAll(async () => {
    await env.cleanup();
  });

  beforeEach(async () => {
    await env.clearDb();
  });

  test('issues JWT on login and validates it on protected /api/auth/me', async () => {
    const username = 'integration_user';
    const password = 'testpass123';

    const registerRes = await env.api
      .post('/api/auth/register')
      .send({ username, password });

    expect(registerRes.status).toBe(201);

    const loginRes = await env.api
      .post('/api/auth/login')
      .send({ username, password });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();

    const meRes = await env.api
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.username).toBe(username);

    const invalidTokenRes = await env.api
      .get('/api/auth/me')
      .set('Authorization', 'Bearer definitely_invalid_token');

    expect(invalidTokenRes.status).toBe(401);
  });
});
