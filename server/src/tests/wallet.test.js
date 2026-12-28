import mongoose from 'mongoose';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { Wallet } from '../modules/wallet/wallet.model.js';
import { clearTestDB, createVerifiedAgent, startTestDB, stopTestDB } from './testHelper.js';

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

describe('Wallet Concurrency & Idempotency', () => {
  it('double submit with same Idempotency-Key charges once', async () => {
    const learner = await createVerifiedAgent({ name: 'Learner', email: 'l@example.com' });
    const teacher = await createVerifiedAgent({ name: 'Teacher', email: 't@example.com' });
    const skillId = new mongoose.Types.ObjectId().toString();
    const payload = {
      teacherId: teacher.user.id,
      skillId,
      startsAt: new Date(Date.now() + 86400000).toISOString(),
      durationMin: 60,
    };

    const res1 = await learner.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .set('Idempotency-Key', 'idem-key-123')
      .send(payload);
    expect(res1.status).toBe(201);

    const res2 = await learner.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .set('Idempotency-Key', 'idem-key-123')
      .send(payload);
    expect(res2.status).toBe(200);

    const wallet = await Wallet.findOne({ userId: learner.user.id }).lean();
    expect(wallet.balance).toBe(180);
    expect(wallet.held).toBe(60);
  });

  it('20 parallel session requests cannot overdraw the wallet (180 credits -> max 3 x 60m sessions)', async () => {
    const learner = await createVerifiedAgent({ name: 'Learner', email: 'l2@example.com' });
    const teacher = await createVerifiedAgent({ name: 'Teacher', email: 't2@example.com' });
    const skillId = new mongoose.Types.ObjectId().toString();

    const requests = Array.from({ length: 20 }, (_, i) =>
      learner.agent
        .post('/api/sessions')
        .set('Origin', env.CLIENT_URL)
        .set('X-CSRF-Token', learner.csrfToken)
        .send({
          teacherId: teacher.user.id,
          skillId,
          startsAt: new Date(Date.now() + (i + 1) * 3600000).toISOString(),
          durationMin: 60,
        }),
    );

    const results = await Promise.all(requests);
    const createdCount = results.filter((r) => r.status === 201).length;
    expect(createdCount).toBe(3);

    const wallet = await Wallet.findOne({ userId: learner.user.id }).lean();
    expect(wallet.balance).toBe(180);
    expect(wallet.held).toBe(180);
    expect(wallet.balance - wallet.held).toBeGreaterThanOrEqual(0);
  });
});
