import mongoose from 'mongoose';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { runAutoComplete } from '../jobs/autoComplete.job.js';
import { SessionCreditTransaction } from '../modules/sessions/sessionCreditTransaction.model.js';
import { runExpireRequests } from '../jobs/expireRequests.job.js';
import { runLedgerReconcile } from '../jobs/ledgerReconcile.job.js';
import { runSessionReminders } from '../jobs/sessionReminders.job.js';
import { Notification } from '../modules/notifications/notification.model.js';
import { Session } from '../modules/sessions/session.model.js';
import { LedgerEntry } from '../modules/wallet/ledger.model.js';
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

async function assertWalletInvariant(userId) {
  const [wallet, entries] = await Promise.all([
    Wallet.findOne({ userId }).lean(),
    LedgerEntry.find({ userId }).lean(),
  ]);
  expect(wallet.held).toBeGreaterThanOrEqual(0);
  const sum = entries.reduce((acc, e) => {
    if (e.direction === 'credit') return acc + e.amount;
    if (e.direction === 'debit') return acc - e.amount;
    return acc;
  }, 0);
  expect(wallet.balance).toBe(sum);
}

describe('Background Jobs & Idempotency', () => {
  it('expires requests, waits for both confirmations after auto-completion, sends reminders once, and detects ledger drift', async () => {
    const teacher = await createVerifiedAgent({ name: 'Job Teacher', email: 'jobt@example.com' });
    const learner = await createVerifiedAgent({ name: 'Job Learner', email: 'jobl@example.com' });

    // 1. Requested session -> expires after 72h
    const reqRes = await learner.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .set('Idempotency-Key', 'job-exp-1')
      .send({
        teacherId: teacher.user.id,
        skillId: String(new mongoose.Types.ObjectId()),
        startsAt: new Date(Date.now() + 96 * 60 * 60 * 1000).toISOString(),
        durationMin: 60,
      });
    const expSessionId = reqRes.body.data.session._id;

    // 2. Scheduled session -> reminders & auto-complete 24h after end time
    const startAt = new Date(Date.now() + 12 * 60 * 60 * 1000);
    const schedRes = await learner.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .set('Idempotency-Key', 'job-auto-1')
      .send({
        teacherId: teacher.user.id,
        skillId: String(new mongoose.Types.ObjectId()),
        startsAt: startAt.toISOString(),
        durationMin: 60,
      });
    const autoSessionId = schedRes.body.data.session._id;

    await teacher.agent
      .post(`/api/sessions/${autoSessionId}/accept`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', teacher.csrfToken)
      .send({});

    // Reminders sent once (running twice creates no duplicates)
    await runSessionReminders(new Date());
    await runSessionReminders(new Date());
    const remNotifs = await Notification.find({ type: 'SESSION_REMINDER' }).lean();
    expect(remNotifs).toHaveLength(2); // 1 for teacher, 1 for learner

    // Expire requests after 72h (running twice changes nothing the second time)
    const after73h = new Date(Date.now() + 73 * 60 * 60 * 1000);
    await runExpireRequests(after73h);
    await runExpireRequests(after73h);

    const expDoc = await Session.findById(expSessionId).lean();
    expect(expDoc.status).toBe('expired');
    await assertWalletInvariant(learner.user.id);

    // Auto-complete 24h after end time (startAt + 60m + 24h + 1m)
    const afterEndPlus24h = new Date(startAt.getTime() + 60 * 60 * 1000 + 25 * 60 * 60 * 1000);
    await runAutoComplete(afterEndPlus24h);
    await runAutoComplete(afterEndPlus24h);

    const autoDoc = await Session.findById(autoSessionId).lean();
    expect(autoDoc.status).toBe('completed');
    expect(autoDoc.confirmations).toMatchObject({ teacher: false, learner: false });
    expect(await SessionCreditTransaction.countDocuments({ sessionId: autoSessionId })).toBe(0);

    let teacherWallet = await Wallet.findOne({ userId: teacher.user.id }).lean();
    expect(teacherWallet.balance).toBe(180); // Auto-completion does not transfer credits.
    await learner.agent
      .post(`/api/sessions/${autoSessionId}/confirm`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken);
    await teacher.agent
      .post(`/api/sessions/${autoSessionId}/confirm`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', teacher.csrfToken);
    expect((await Session.findById(autoSessionId).lean()).status).toBe('settled');
    teacherWallet = await Wallet.findOne({ userId: teacher.user.id }).lean();
    expect(teacherWallet.balance).toBe(181);
    await assertWalletInvariant(teacher.user.id);
    await assertWalletInvariant(learner.user.id);

    // Ledger reconcile: clean first, then detects drift
    const cleanRec = await runLedgerReconcile();
    expect(cleanRec.driftCount).toBe(0);

    await Wallet.updateOne({ userId: teacher.user.id }, { $inc: { balance: 15 } });
    const driftRec = await runLedgerReconcile();
    expect(driftRec.driftCount).toBe(1);
  });
});
