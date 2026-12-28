import mongoose from 'mongoose';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { Wallet } from '../modules/wallet/wallet.model.js';
import { LedgerEntry } from '../modules/wallet/ledger.model.js';
import { SessionCreditTransaction } from '../modules/sessions/sessionCreditTransaction.model.js';
import { Session } from '../modules/sessions/session.model.js';
import { clearTestDB, createVerifiedAgent, startTestDB, stopTestDB } from './testHelper.js';

beforeAll(async () => {
  app.set('testSkipRateLimit', true);
  await startTestDB();
  await SessionCreditTransaction.createIndexes();
});

afterAll(async () => {
  await stopTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

describe('Sessions State Machine & Settlement', () => {
  it('charges one learner credit only after both confirmations and never debits the tutor', async () => {
    const learner = await createVerifiedAgent({ name: 'Learner', email: 'l3@example.com' });
    const teacher = await createVerifiedAgent({ name: 'Teacher', email: 't3@example.com' });
    const skillId = new mongoose.Types.ObjectId().toString();

    const created = await learner.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .send({
        teacherId: teacher.user.id,
        skillId,
        startsAt: new Date(Date.now() + 86400000).toISOString(),
        durationMin: 60,
      });
    expect(created.status).toBe(201);
    const sessionId = created.body.data.session._id;

    // Learner cannot accept -> 403
    const learnerAccept = await learner.agent
      .post(`/api/sessions/${sessionId}/accept`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken);
    expect(learnerAccept.status).toBe(403);

    // Teacher accepts -> scheduled
    const teacherAccept = await teacher.agent
      .post(`/api/sessions/${sessionId}/accept`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', teacher.csrfToken)
      .send({ meetingUrl: 'https://meet.example.com/room-1' });
    expect(teacherAccept.status).toBe(200);
    expect(teacherAccept.body.data.session.status).toBe('scheduled');

    // Declining a scheduled session -> 409 INVALID_TRANSITION
    const invalidDecline = await teacher.agent
      .post(`/api/sessions/${sessionId}/decline`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', teacher.csrfToken);
    expect(invalidDecline.status).toBe(409);
    expect(invalidDecline.body.error.code).toBe('INVALID_TRANSITION');

    const before = await Promise.all([
      Wallet.findOne({ userId: learner.user.id }).lean(),
      Wallet.findOne({ userId: teacher.user.id }).lean(),
    ]);
    expect(before[0].held).toBe(1);
    expect(before[0].balance).toBe(180);
    expect(before[1].balance).toBe(180);

    // The learner's first and repeated confirmation do not settle or debit credits.
    const learnerConfirm = await learner.agent
      .post(`/api/sessions/${sessionId}/confirm`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken);
    expect(learnerConfirm.status).toBe(200);
    await learner.agent
      .post(`/api/sessions/${sessionId}/confirm`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken);
    expect(await SessionCreditTransaction.countDocuments({ sessionId })).toBe(0);

    const finalRes = await teacher.agent
      .post(`/api/sessions/${sessionId}/confirm`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', teacher.csrfToken);

    expect(finalRes.status).toBe(200);
    expect(finalRes.body.data.session.status).toBe('settled');

    const [learnerWallet, teacherWallet] = await Promise.all([
      Wallet.findOne({ userId: learner.user.id }).lean(),
      Wallet.findOne({ userId: teacher.user.id }).lean(),
    ]);
    expect(learnerWallet.balance).toBe(179);
    expect(learnerWallet.held).toBe(0);
    expect(teacherWallet.balance).toBe(181);

    const transaction = await SessionCreditTransaction.findOne({ sessionId }).lean();
    expect(transaction.deductedCredits).toBe(1);
    expect(transaction.creditedCredits).toBe(1);
    expect(transaction.status).toBe('COMPLETED');
    expect(String(transaction.learnerId)).toBe(learner.user.id);
    expect(String(transaction.tutorId)).toBe(teacher.user.id);
    expect(await LedgerEntry.countDocuments({ sessionId, type: 'RELEASE_OUT', amount: 1 })).toBe(1);
    expect(await LedgerEntry.countDocuments({ sessionId, type: 'RELEASE_IN', amount: 1 })).toBe(1);

    // Repeated confirmations after settlement do not create another transaction.
    await teacher.agent
      .post(`/api/sessions/${sessionId}/confirm`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', teacher.csrfToken);
    expect(await SessionCreditTransaction.countDocuments({ sessionId })).toBe(1);
    expect((await Wallet.findOne({ userId: learner.user.id }).lean()).balance).toBe(179);
  });

  it('blocks the final confirmation when the learner has no credit and leaves settlement uncommitted', async () => {
    const learner = await createVerifiedAgent({ name: 'No Credit Learner', email: 'no-credit-learner@example.com' });
    const teacher = await createVerifiedAgent({ name: 'No Credit Tutor', email: 'no-credit-tutor@example.com' });
    const created = await learner.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .send({
        teacherId: teacher.user.id,
        skillId: new mongoose.Types.ObjectId().toString(),
        startsAt: new Date(Date.now() + 86400000).toISOString(),
        durationMin: 60,
      });
    const sessionId = created.body.data.session._id;
    await teacher.agent
      .post(`/api/sessions/${sessionId}/accept`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', teacher.csrfToken)
      .send({});
    await learner.agent
      .post(`/api/sessions/${sessionId}/confirm`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken);

    await Wallet.updateOne({ userId: learner.user.id }, { $set: { balance: 0 } });
    const denied = await teacher.agent
      .post(`/api/sessions/${sessionId}/confirm`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', teacher.csrfToken);

    expect(denied.status).toBe(402);
    expect(denied.body.error.code).toBe('INSUFFICIENT_CREDITS');
    expect(denied.body.error.message).toMatch(/at least 1 credit/i);
    expect((await Session.findById(sessionId).lean()).status).toBe('scheduled');
    expect(await SessionCreditTransaction.countDocuments({ sessionId })).toBe(0);
    expect((await Wallet.findOne({ userId: teacher.user.id }).lean()).balance).toBe(180);
  });
});
