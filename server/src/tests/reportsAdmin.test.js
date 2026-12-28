import mongoose from 'mongoose';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { AuditLog } from '../modules/admin/auditLog.model.js';
import { User } from '../modules/users/user.model.js';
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
  expect(wallet).toBeTruthy();
  expect(wallet.held).toBeGreaterThanOrEqual(0);
  const sum = entries.reduce((acc, e) => {
    if (e.direction === 'credit') return acc + e.amount;
    if (e.direction === 'debit') return acc - e.amount;
    return acc;
  }, 0);
  expect(wallet.balance).toBe(sum);
}

describe('Reports & Admin APIs', () => {
  it('enforces report rules, admin role checks, suspend token revocation, wallet adjustments, dispute resolution, auditLogs, and money invariants', async () => {
    const admin = await createVerifiedAgent({ name: 'Admin User', email: 'admin_rep@example.com' });
    await User.updateOne({ _id: admin.user.id }, { $set: { role: 'admin' } });

    const alice = await createVerifiedAgent({ name: 'Alice Rep', email: 'alice_rep@example.com' });
    const bob = await createVerifiedAgent({ name: 'Bob Rep', email: 'bob_rep@example.com' });

    // Reporting self -> 400
    const selfReport = await alice.agent
      .post('/api/reports')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', alice.csrfToken)
      .send({ targetUserId: alice.user.id, reason: 'spam' });
    expect(selfReport.status).toBe(400);

    // Any signed-in user can create a report -> 201
    const repRes = await alice.agent
      .post('/api/reports')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', alice.csrfToken)
      .send({ targetUserId: bob.user.id, reason: 'no_show', details: 'Did not join call' });
    expect(repRes.status).toBe(201);
    const reportId = repRes.body.data.report.id;

    // Non-admin gets 403 on all /admin/* endpoints
    const nonAdminReports = await alice.agent.get('/api/admin/reports');
    expect(nonAdminReports.status).toBe(403);

    const nonAdminAdjust = await alice.agent
      .post(`/api/admin/wallets/${bob.user.id}/adjust`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', alice.csrfToken)
      .send({ amountMin: 30, direction: 'add', reason: 'Unauthorized attempt' });
    expect(nonAdminAdjust.status).toBe(403);

    // Admin lists & resolves report
    const adminList = await admin.agent.get('/api/admin/reports');
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.reports).toHaveLength(1);

    const resolveRep = await admin.agent
      .post(`/api/admin/reports/${reportId}/resolve`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'resolved', reason: 'Reviewed evidence and warned user' });
    expect(resolveRep.status).toBe(200);
    expect(resolveRep.body.data.report.status).toBe('resolved');

    // Wallet adjust requires reason and writes ADJUSTMENT ledger entry
    const missingReason = await admin.agent
      .post(`/api/admin/wallets/${alice.user.id}/adjust`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ amountMin: 60, direction: 'add' });
    expect(missingReason.status).toBe(400);

    const adjustOk = await admin.agent
      .post(`/api/admin/wallets/${alice.user.id}/adjust`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ amountMin: 60, direction: 'add', reason: 'Compensation for outage' });
    expect(adjustOk.status).toBe(200);
    expect(adjustOk.body.data.wallet.balance).toBe(240);
    await assertWalletInvariant(alice.user.id);

    // Disputed session resolved by admin (refund)
    const sessRes = await alice.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', alice.csrfToken)
      .set('Idempotency-Key', 'adm-dispute-1')
      .send({
        teacherId: bob.user.id,
        skillId: String(new mongoose.Types.ObjectId()),
        startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        durationMin: 60,
      });
    const sessionId = sessRes.body.data.session._id;

    await bob.agent
      .post(`/api/sessions/${sessionId}/accept`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', bob.csrfToken)
      .send({});
    await alice.agent
      .post(`/api/sessions/${sessionId}/dispute`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', alice.csrfToken)
      .send({ reason: 'Teacher did not show up' });

    const dispRes = await admin.agent
      .post(`/api/admin/sessions/${sessionId}/resolve`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ outcome: 'refund', reason: 'Confirmed no-show from logs' });
    expect(dispRes.status).toBe(200);
    expect(dispRes.body.data.session.status).toBe('settled');

    // Resolving again returns 404 (not disputed anymore, cannot double-refund)
    const dispAgain = await admin.agent
      .post(`/api/admin/sessions/${sessionId}/resolve`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ outcome: 'refund', reason: 'Second attempt' });
    expect(dispAgain.status).toBe(404);

    await assertWalletInvariant(alice.user.id);
    await assertWalletInvariant(bob.user.id);

    // Suspend user -> revokes refresh tokens & blocks login
    const suspRes = await admin.agent
      .post(`/api/admin/users/${bob.user.id}/suspend`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ reason: 'Repeated no-shows' });
    expect(suspRes.status).toBe(200);

    const bobRefresh = await bob.agent
      .post('/api/auth/refresh')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', bob.csrfToken);
    expect(bobRefresh.status).toBe(401);

    const bobLogin = await bob.agent
      .post('/api/auth/login')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', bob.csrfToken)
      .send({ email: 'bob_rep@example.com', password: 'StrongPassword!99' });
    expect(bobLogin.status).toBe(403);
    expect(bobLogin.body.error.code).toBe('ACCOUNT_SUSPENDED');

    const logs = await AuditLog.find({ kind: 'admin', actorId: admin.user.id }).lean();
    expect(logs.map((l) => l.action)).toEqual(
      expect.arrayContaining(['REPORT_RESOLVED', 'WALLET_ADJUSTED', 'DISPUTE_RESOLVED', 'USER_SUSPENDED']),
    );
  });
});
