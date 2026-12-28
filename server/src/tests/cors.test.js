import cors from 'cors';
import express from 'express';
import request from 'supertest';
import { app } from '../app.js';
import { buildCorsOptions } from '../config/cors.js';
import { errorHandler } from '../middleware/error.js';
import { clearTestDB, createAuthedAgent, startTestDB, stopTestDB } from './testHelper.js';

function createProdCorsApp(origins) {
  const testApp = express();
  const prodCors = cors(buildCorsOptions(origins));
  testApp.use(prodCors);
  testApp.options('/{*splat}', prodCors);
  testApp.get('/ping', (_req, res) => res.status(200).json({ ok: true }));
  testApp.post('/ping', (_req, res) => res.status(200).json({ ok: true }));
  testApp.use(errorHandler);
  return testApp;
}

describe('CORS Configuration (Development & Production)', () => {
  it('allows exact development origin http://localhost:5173 with Vary: Origin and credentials', async () => {
    const res = await request(app).get('/health').set('Origin', 'http://localhost:5173');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
    expect(res.headers.vary).toContain('Origin');

    const otherLocal = await request(app).get('/health').set('Origin', 'http://localhost:3000');
    expect(otherLocal.status).toBe(403);
    expect(otherLocal.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('allows requests without an Origin header (server-to-server)', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('handles OPTIONS preflight requests with 204, allowed methods, Authorization & CSRF headers', async () => {
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      const res = await request(app)
        .options('/api/users/me')
        .set('Origin', 'http://localhost:5173')
        .set('Access-Control-Request-Method', method)
        .set(
          'Access-Control-Request-Headers',
          'Content-Type, Authorization, X-Requested-With, X-CSRF-Token',
        );

      expect(res.status).toBe(204);
      expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
      expect(res.headers['access-control-allow-credentials']).toBe('true');
      expect(res.headers['access-control-allow-methods']).toContain(method);
      expect(res.headers['access-control-allow-headers']).toContain('Authorization');
      expect(res.headers['access-control-allow-headers']).toContain('X-CSRF-Token');
      expect(res.headers['access-control-allow-headers']).toContain('X-Requested-With');
      expect(res.headers.vary).toContain('Origin');
    }
  });

  it('rejects unauthorized external origins without reflecting Origin or exposing stack traces', async () => {
    const evilOrigin = 'https://evil-attacker.example.com';
    const res = await request(app).get('/health').set('Origin', evilOrigin);

    expect(res.status).toBe(403);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('CORS_NOT_ALLOWED');
    expect(res.body.error.stack).toBeUndefined();

    const preflight = await request(app)
      .options('/api/auth/login')
      .set('Origin', evilOrigin)
      .set('Access-Control-Request-Method', 'POST');

    expect(preflight.status).toBe(403);
    expect(preflight.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('enforces explicit production allowlist, supports multiple origins, and ignores wildcard *', async () => {
    const prodApp = createProdCorsApp([
      'https://app.skillswap.example',
      'https://www.skillswap.example',
      '*',
    ]);

    const ok1 = await request(prodApp)
      .get('/ping')
      .set('Origin', 'https://app.skillswap.example');
    expect(ok1.status).toBe(200);
    expect(ok1.headers['access-control-allow-origin']).toBe('https://app.skillswap.example');
    expect(ok1.headers['access-control-allow-credentials']).toBe('true');

    const ok2 = await request(prodApp)
      .get('/ping')
      .set('Origin', 'https://www.skillswap.example');
    expect(ok2.status).toBe(200);
    expect(ok2.headers['access-control-allow-origin']).toBe('https://www.skillswap.example');

    const blockedDev = await request(prodApp)
      .get('/ping')
      .set('Origin', 'http://localhost:5173');
    expect(blockedDev.status).toBe(403);
    expect(blockedDev.headers['access-control-allow-origin']).toBeUndefined();

    const blockedStar = await request(prodApp)
      .get('/ping')
      .set('Origin', 'https://random.example');
    expect(blockedStar.status).toBe(403);
  });
});

describe('CORS + Cookie Auth + CSRF End-to-End', () => {
  beforeAll(async () => {
    app.set('testSkipRateLimit', true);
    await startTestDB();
  });

  afterAll(async () => {
    await stopTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  it('supports cookie-authenticated, CSRF-protected PATCH and GET requests from allowed Origin', async () => {
    const { agent, csrfToken } = await createAuthedAgent({
      name: 'CORS User',
      email: 'cors-user@example.com',
    });

    const patchRes = await agent
      .patch('/api/users/me')
      .set('Origin', 'http://localhost:5173')
      .set('X-CSRF-Token', csrfToken)
      .set('Authorization', 'Bearer ignored-cookie-used')
      .send({ name: 'CORS Updated' });

    expect(patchRes.status).toBe(200);
    expect(patchRes.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(patchRes.headers['access-control-allow-credentials']).toBe('true');
    expect(patchRes.body.data.user.name).toBe('CORS Updated');
  });
});
