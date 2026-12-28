import request from 'supertest';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { User } from '../modules/users/user.model.js';
import { LedgerEntry } from '../modules/wallet/ledger.model.js';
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

describe('Signup Bonus & Email Verification Security', () => {
  it('shows balance 0 and pendingBonus 180 before verification, grants SIGNUP_BONUS once even under parallel verify calls, and rejects reuse', async () => {
    const { agent, regRes, user } = await createAuthedAgent({
      name: 'Bonus Tester',
      email: 'bonus_test@example.com',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.data.emailSent).toBe(true);

    const beforeWallet = await agent.get('/api/wallet/me');
    expect(beforeWallet.status).toBe(200);
    expect(beforeWallet.body.data.wallet.balance).toBe(0);
    expect(beforeWallet.body.data.wallet.pendingBonus).toBe(180);

    const rawToken = generateOpaqueToken(32);
    await User.updateOne(
      { _id: user.id },
      {
        $set: {
          verifyTokenHash: hashToken(rawToken),
          verifyTokenExp: new Date(Date.now() + 60 * 60 * 1000),
        },
      },
    );

    const anonAgent = request.agent(app);
    const anonCsrf = (await anonAgent.get('/api/auth/csrf')).body.data.csrfToken;

    // Parallel verification requests: both may race, but SIGNUP_BONUS must be written exactly once
    const [res1, res2] = await Promise.all([
      anonAgent
        .post('/api/auth/verify-email')
        .set('Origin', env.CLIENT_URL)
        .set('X-CSRF-Token', anonCsrf)
        .send({ token: rawToken }),
      anonAgent
        .post('/api/auth/verify-email')
        .set('Origin', env.CLIENT_URL)
        .set('X-CSRF-Token', anonCsrf)
        .send({ token: rawToken }),
    ]);

    expect([res1.status, res2.status]).toContain(200);

    // Reusing the token afterwards must return 400 TOKEN_INVALID
    const reuseRes = await anonAgent
      .post('/api/auth/verify-email')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', anonCsrf)
      .send({ token: rawToken });
    expect(reuseRes.status).toBe(400);
    expect(reuseRes.body.error.code).toBe('TOKEN_INVALID');

    const afterWallet = await agent.get('/api/wallet/me');
    expect(afterWallet.status).toBe(200);
    expect(afterWallet.body.data.wallet.balance).toBe(180);
    expect(afterWallet.body.data.wallet.pendingBonus).toBe(0);

    const bonusEntries = await LedgerEntry.find({ userId: user.id, type: 'SIGNUP_BONUS' }).lean();
    expect(bonusEntries).toHaveLength(1);
    expect(bonusEntries[0].amount).toBe(180);
  });
});
