import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, vi } from 'vitest';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { createLogger } from '../config/logger.js';
import { RefreshToken } from '../modules/auth/refreshToken.model.js';
import { Profile } from '../modules/users/profile.model.js';
import { User } from '../modules/users/user.model.js';
import { LedgerEntry } from '../modules/wallet/ledger.model.js';
import { Wallet } from '../modules/wallet/wallet.model.js';
import { emailService } from '../utils/emailService.js';
import { generateOpaqueToken, hashToken } from '../utils/tokens.js';
import { clearTestDB, createAuthedAgent, startTestDB, stopTestDB } from './testHelper.js';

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

afterEach(() => {
  vi.restoreAllMocks();
});

describe('CSRF, Origin & Cache-Control protection', () => {
  it('GET /api/auth/csrf sets sa_csrf cookie and returns only { success: true, data: { csrfToken } }', async () => {
    const res = await request(app).get('/api/auth/csrf');
    expect(res.status).toBe(200);
    expect(res.body.csrfToken).toBeUndefined();
    expect(res.body.success).toBe(true);
    expect(typeof res.body.data.csrfToken).toBe('string');
    expect(res.headers['cache-control']).toBe('no-store');

    const cookies = res.headers['set-cookie'] || [];
    const csrfCookie = cookies.find((c) => c.startsWith('sa_csrf='));
    expect(csrfCookie).toContain('HttpOnly');
    expect(csrfCookie).toContain('SameSite=Lax');
    expect(csrfCookie).toContain('Path=/');
  });

  it('blocks POST without CSRF token -> 403 CSRF_INVALID', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', env.CLIENT_URL)
      .send({ email: 'a@example.com', password: 'Password123!' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('blocks POST with wrong CSRF token -> 403 CSRF_INVALID', async () => {
    const agent = request.agent(app);
    await agent.get('/api/auth/csrf');

    const res = await agent
      .post('/api/auth/login')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', 'deadbeef'.repeat(8))
      .send({ email: 'a@example.com', password: 'Password123!' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('blocks POST with wrong Origin or wrong Referer -> 403', async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');

    const wrongOriginRes = await agent
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example.com')
      .set('X-CSRF-Token', csrfRes.body.data.csrfToken)
      .send({ email: 'a@example.com', password: 'Password123!' });

    expect(wrongOriginRes.status).toBe(403);
    expect(['CORS_NOT_ALLOWED', 'CSRF_INVALID']).toContain(wrongOriginRes.body.error.code);

    const wrongRefererRes = await agent
      .post('/api/auth/login')
      .set('Referer', 'https://evil.example.com/attack.html')
      .set('X-CSRF-Token', csrfRes.body.data.csrfToken)
      .send({ email: 'a@example.com', password: 'Password123!' });

    expect(wrongRefererRes.status).toBe(403);
    expect(wrongRefererRes.body.error.code).toBe('CSRF_INVALID');
  });

  it('requires a CSRF cookie and matching header before registration validation', async () => {
    const agent = request.agent(app);
    const csrfToken = (await agent.get('/api/auth/csrf')).body.data.csrfToken;
    const payload = {
      name: '',
      email: 'csrf-registration@example.com',
      password: '',
    };

    const missingHeader = await agent
      .post('/api/auth/register')
      .set('Origin', env.CLIENT_URL)
      .send(payload);

    expect(missingHeader.status).toBe(403);
    expect(missingHeader.body.error.code).toBe('CSRF_INVALID');
    expect(missingHeader.body.error.message).toBe('Missing CSRF token');

    const validCsrf = await agent
      .post('/api/auth/register')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', csrfToken)
      .send(payload);

    expect(validCsrf.status).toBe(400);
    expect(validCsrf.body.error.code).toBe('VALIDATION_ERROR');
    expect(await User.countDocuments({ email: payload.email })).toBe(0);
  });
});

describe('Authentication, Cookies, Verification Bonus & Token Security', () => {
  it('rejects invalid emails, missing fields, and weak passwords before writing accounts', async () => {
    const agent = request.agent(app);
    const csrfToken = (await agent.get('/api/auth/csrf')).body.data.csrfToken;
    const invalidPayloads = [
      { name: 'Test User', email: 'not-an-email', password: 'StrongPassword!99' },
      { email: 'missing-name@example.com', password: 'StrongPassword!99' },
      { name: 'Test User', email: 'weak-password@example.com', password: 'password123' },
    ];

    for (const payload of invalidPayloads) {
      const response = await agent
        .post('/api/auth/register')
        .set('Origin', env.CLIENT_URL)
        .set('X-CSRF-Token', csrfToken)
        .send(payload);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }

    expect(await User.countDocuments()).toBe(0);
  });

  it('does not create an account when the existing-user database check fails', async () => {
    vi.spyOn(User, 'findOne').mockImplementation(() => ({
      select: () => ({ lean: () => Promise.reject(new Error('database unavailable')) }),
    }));

    const agent = request.agent(app);
    const csrfToken = (await agent.get('/api/auth/csrf')).body.data.csrfToken;
    const response = await agent
      .post('/api/auth/register')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'Test User',
        email: 'db-failure@example.com',
        password: 'StrongPassword!99',
      });

    expect(response.status).toBe(500);
    expect(await User.countDocuments({ email: 'db-failure@example.com' })).toBe(0);
  });

  it('keeps a failed verification email non-fatal and reports the delivery status', async () => {
    const previousEmailMode = env.EMAIL_MODE;
    env.EMAIL_MODE = 'smtp';
    vi.spyOn(emailService, 'sendVerificationEmail').mockRejectedValue(new Error('mail unavailable'));

    try {
      const { regRes, user } = await createAuthedAgent({ email: 'mail-failure@example.com' });

      expect(regRes.status).toBe(201);
      expect(regRes.body.data.emailSent).toBe(false);
      expect(user.email).toBe('mail-failure@example.com');
      expect(await User.countDocuments({ email: user.email })).toBe(1);
      expect(await Profile.countDocuments({ userId: user.id })).toBe(1);
      expect(await Wallet.countDocuments({ userId: user.id })).toBe(1);
      expect(await RefreshToken.countDocuments({ userId: user.id, revokedAt: null })).toBe(1);
    } finally {
      env.EMAIL_MODE = previousEmailMode;
    }
  });

  it('keeps one normalized account and allows its owner to recover by logging in', async () => {
    const { agent, csrfToken, regRes, user } = await createAuthedAgent({
      email: 'recovery@example.com',
      password: 'StrongPassword!99',
    });
    expect(regRes.status).toBe(201);

    const conflict = await agent
      .post('/api/auth/register')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'Test User',
        email: ' RECOVERY@EXAMPLE.COM ',
        password: 'DifferentPassword!99',
      });

    expect(conflict.status).toBe(409);
      expect(conflict.body.error.details[0].message).toMatch(/log in/i);

    const login = await agent
      .post('/api/auth/login')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'RECOVERY@example.com', password: 'StrongPassword!99' });

    expect(login.status).toBe(200);
    expect(login.body.data.user.id).toBe(user.id);
    expect(await User.countDocuments({ email: user.email })).toBe(1);
  });

  it('rolls back account records when JWT generation fails', async () => {
    const previousSecret = env.ACCESS_TOKEN_SECRET;
    env.ACCESS_TOKEN_SECRET = '';

    try {
      const agent = request.agent(app);
      const csrfToken = (await agent.get('/api/auth/csrf')).body.data.csrfToken;
      const response = await agent
        .post('/api/auth/register')
        .set('Origin', env.CLIENT_URL)
        .set('X-CSRF-Token', csrfToken)
        .send({
          name: 'Test User',
          email: 'jwt-failure@example.com',
          password: 'StrongPassword!99',
        });

      expect(response.status).toBe(500);
      expect(await User.countDocuments({ email: 'jwt-failure@example.com' })).toBe(0);
      expect(await Profile.countDocuments()).toBe(0);
      expect(await Wallet.countDocuments()).toBe(0);
      expect(await RefreshToken.countDocuments()).toBe(0);
    } finally {
      env.ACCESS_TOKEN_SECRET = previousSecret;
    }
  });

  it('allows only one account when same-email registrations race', async () => {
    const prepareAgent = async () => {
      const agent = request.agent(app);
      const csrfToken = (await agent.get('/api/auth/csrf')).body.data.csrfToken;
      return { agent, csrfToken };
    };
    const [first, second] = await Promise.all([prepareAgent(), prepareAgent()]);
    const submit = ({ agent, csrfToken }) =>
      agent
        .post('/api/auth/register')
        .set('Origin', env.CLIENT_URL)
        .set('X-CSRF-Token', csrfToken)
        .send({
          name: 'Test User',
          email: 'race@example.com',
          password: 'StrongPassword!99',
        });

    const responses = await Promise.all([submit(first), submit(second)]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await User.countDocuments({ email: 'race@example.com' })).toBe(1);
    expect(await Profile.countDocuments()).toBe(1);
    expect(await Wallet.countDocuments()).toBe(1);
    expect(await RefreshToken.countDocuments({ revokedAt: null })).toBe(1);
  });

  it('registers with wallet balance 0, grants 180 signup bonus on verify-email, sets sa_access/sa_refresh cookies', async () => {
    const { agent, csrfToken, regRes, user } = await createAuthedAgent({
      email: 'aarav@example.com',
    });

    expect(regRes.status).toBe(201);
    expect(user.email).toBe('aarav@example.com');
    expect(user.emailVerified).toBe(false);
    expect(JSON.stringify(regRes.body)).not.toContain('accessToken');
    expect(JSON.stringify(regRes.body)).not.toContain('refreshToken');

    const cookies = regRes.headers['set-cookie'] || [];
    const accessCookie = cookies.find((c) => c.startsWith('sa_access='));
    const refreshCookie = cookies.find((c) => c.startsWith('sa_refresh='));
    expect(accessCookie).toContain('HttpOnly');
    expect(accessCookie).toContain('Path=/');
    expect(accessCookie).toContain('SameSite=Lax');
    expect(refreshCookie).toContain('HttpOnly');
    expect(refreshCookie).toContain('Path=/api/auth');

    const walletBefore = await Wallet.findOne({ userId: user.id });
    expect(walletBefore.balance).toBe(0);

    // Verify email -> grants 180 signup bonus once
    const rawVerify = generateOpaqueToken(32);
    await User.updateOne(
      { _id: user.id },
      {
        $set: {
          verifyTokenHash: hashToken(rawVerify),
          verifyTokenExp: new Date(Date.now() + 3600000),
        },
      },
    );

    const verifyRes = await agent
      .post('/api/auth/verify-email')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', csrfToken)
      .send({ token: rawVerify });
    expect(verifyRes.status).toBe(200);

    const walletAfter = await Wallet.findOne({ userId: user.id });
    expect(walletAfter.balance).toBe(180);
    const ledger = await LedgerEntry.findOne({
      userId: user.id,
      idempotencyKey: `bonus:${user.id}`,
    });
    expect(ledger.type).toBe('SIGNUP_BONUS');
    expect(ledger.amount).toBe(180);
  });

  it('returns generic error on wrong password and locks account after 5 failures with Retry-After', async () => {
    await createAuthedAgent({ email: 'meera@example.com', password: 'CorrectPassword!1' });

    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken;

    for (let i = 0; i < 5; i += 1) {
      const failRes = await agent
        .post('/api/auth/login')
        .set('Origin', env.CLIENT_URL)
        .set('X-CSRF-Token', csrfToken)
        .send({ email: 'meera@example.com', password: 'WrongPassword!1' });
      expect(failRes.status).toBe(401);
      expect(failRes.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(failRes.body.error.message).toBe('Email or password is incorrect');
    }

    const lockedRes = await agent
      .post('/api/auth/login')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'meera@example.com', password: 'CorrectPassword!1' });

    expect(lockedRes.status).toBe(401);
    expect(lockedRes.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(lockedRes.body.error.message).toBe('Email or password is incorrect');
    expect(Number(lockedRes.headers['retry-after'])).toBeGreaterThan(0);
  }, 60000);

  it('rotates refresh token and revokes entire family on reuse', async () => {
    const { agent, csrfToken, regRes, user } = await createAuthedAgent({ email: 'rohan@example.com' });
    const firstCookies = regRes.headers['set-cookie'];
    const firstRefreshCookie = firstCookies.find((c) => c.startsWith('sa_refresh=')).split(';')[0];

    const refreshRes = await agent
      .post('/api/auth/refresh')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', csrfToken);
    expect(refreshRes.status).toBe(200);

    const replayAgent = request.agent(app);
    const csrf2 = (await replayAgent.get('/api/auth/csrf')).body.data.csrfToken;
    const reuseRes = await replayAgent
      .post('/api/auth/refresh')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', csrf2)
      .set('Cookie', firstRefreshCookie);

    expect(reuseRes.status).toBe(401);
    const activeTokens = await RefreshToken.countDocuments({ userId: user.id, revokedAt: null });
    expect(activeTokens).toBe(0);
  });

  it('logs out, changes password revoking sessions, and rejects expired, tampered, alg:none, and wrong-alg access tokens', async () => {
    const { agent, csrfToken, user } = await createAuthedAgent({
      email: 'ananya@example.com',
      password: 'OldPassword!99',
    });

    const meOk = await agent.get('/api/auth/me');
    expect(meOk.status).toBe(200);
    expect(meOk.headers['cache-control']).toBe('no-store');

    const changeRes = await agent
      .post('/api/auth/change-password')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', csrfToken)
      .send({ currentPassword: 'OldPassword!99', newPassword: 'NewPassword!99' });
    expect(changeRes.status).toBe(200);
    expect(await RefreshToken.countDocuments({ userId: user.id, revokedAt: null })).toBe(0);

    const meAfterChange = await agent.get('/api/auth/me');
    expect(meAfterChange.status).toBe(401);

    // Expired token
    const expired = jwt.sign({ role: 'user', fam: 'f1' }, env.ACCESS_TOKEN_SECRET, {
      algorithm: 'HS256',
      expiresIn: -10,
      issuer: 'skillswap-api',
      audience: 'skillswap-client',
      subject: user.id,
    });
    expect((await request(app).get('/api/auth/me').set('Cookie', [`sa_access=${expired}`])).status).toBe(
      401,
    );

    // Wrong algorithm (HS384)
    const wrongAlg = jwt.sign({ role: 'user', fam: 'f1' }, env.ACCESS_TOKEN_SECRET, {
      algorithm: 'HS384',
      expiresIn: '15m',
      issuer: 'skillswap-api',
      audience: 'skillswap-client',
      subject: user.id,
    });
    expect((await request(app).get('/api/auth/me').set('Cookie', [`sa_access=${wrongAlg}`])).status).toBe(
      401,
    );

    // alg: none token
    const headerB64 = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payloadB64 = Buffer.from(
      JSON.stringify({ sub: user.id, role: 'user', iss: 'skillswap-api', aud: 'skillswap-client' }),
    ).toString('base64url');
    const noneToken = `${headerB64}.${payloadB64}.`;
    expect((await request(app).get('/api/auth/me').set('Cookie', [`sa_access=${noneToken}`])).status).toBe(
      401,
    );

    // Tampered token
    const tampered = `${wrongAlg.slice(0, -4)}xxxx`;
    expect((await request(app).get('/api/auth/me').set('Cookie', [`sa_access=${tampered}`])).status).toBe(
      401,
    );
  });

  it('redacts cookies, authorization, set-cookie, passwords, tokens, secrets, and hashes in pino logs', () => {
    const chunks = [];
    const stream = new PassThrough();
    stream.on('data', (c) => chunks.push(c.toString('utf8')));

    const testLogger = createLogger(stream);
    testLogger.info(
      {
        req: {
          remoteAddress: '203.0.113.8',
          headers: {
            cookie: 'sa_access=secret-jwt-value',
            authorization: 'Bearer secret-bearer',
            'x-csrf-token': 'sensitive-csrf-token',
          },
          body: {
            password: 'MySecretPassword123!',
            token: 'raw-reset-token',
          },
        },
        res: {
          headers: {
            'set-cookie': ['sa_access=topsecret; HttpOnly'],
          },
        },
        payload: {
          secret: 'my-csrf-secret',
          hash: 'sha256-hash-value',
        },
      },
      'Redaction test log',
    );

    const output = chunks.join('');
    expect(output).not.toContain('secret-jwt-value');
    expect(output).not.toContain('secret-bearer');
    expect(output).not.toContain('sensitive-csrf-token');
    expect(output).not.toContain('MySecretPassword123!');
    expect(output).not.toContain('raw-reset-token');
    expect(output).not.toContain('topsecret');
    expect(output).not.toContain('my-csrf-secret');
    expect(output).not.toContain('sha256-hash-value');
    expect(output).not.toContain('203.0.113.8');
    expect(output).toContain('[REDACTED]');
  });
});
