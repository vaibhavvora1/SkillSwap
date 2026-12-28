import bcrypt from 'bcryptjs';
import request from 'supertest';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { ensureOwnerAccount } from '../modules/auth/ownerInit.js';
import { User } from '../modules/users/user.model.js';
import { clearTestDB, createVerifiedAgent, startTestDB, stopTestDB } from './testHelper.js';

beforeAll(async () => {
  app.set('testSkipRateLimit', true);
  await startTestDB();
  await User.syncIndexes();
});

afterAll(async () => {
  await stopTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

describe('Single Permanent Owner Policy & Admin Access', () => {
  it('initializes one permanent Owner with bcrypt hash, prevents duplicates, allows Admin Panel API access, and blocks privilege escalation or deletion', async () => {
    const first = await ensureOwnerAccount();
    expect(first.created).toBe(true);

    // Calling ensureOwnerAccount again must not create a second owner
    const second = await ensureOwnerAccount();
    expect(second.created).toBe(false);
    expect(second.reason).toBe('owner_exists');

    const owners = await User.find({ role: 'owner' }).select('+passwordHash').lean();
    expect(owners).toHaveLength(1);
    expect(owners[0].passwordHash).not.toBe(env.OWNER_PASSWORD);
    expect(await bcrypt.compare(env.OWNER_PASSWORD, owners[0].passwordHash)).toBe(true);

    // Database partial unique index also prevents creating a second owner directly
    await expect(
      User.create({
        email: 'second_owner@skillswap.local',
        passwordHash: owners[0].passwordHash,
        name: 'Rogue Owner',
        role: 'owner',
      }),
    ).rejects.toThrow();

    // Owner can log in and access admin APIs
    const ownerAgent = request.agent(app);
    const ownerCsrf = (await ownerAgent.get('/api/auth/csrf')).body.data.csrfToken;

    const loginRes = await ownerAgent
      .post('/api/auth/login')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', ownerCsrf)
      .send({ email: env.OWNER_EMAIL, password: env.OWNER_PASSWORD });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.role).toBe('owner');

    const adminReportsRes = await ownerAgent.get('/api/admin/reports');
    expect(adminReportsRes.status).toBe(200);

    // Owner can access all Admin Dashboard data endpoints (even on empty collections)
    const [statsRes, usersRes, ledgerRes, skillsRes, sessionsRes, auditRes, settingsRes] =
      await Promise.all([
        ownerAgent.get('/api/admin/stats'),
        ownerAgent.get('/api/admin/users'),
        ownerAgent.get('/api/admin/ledger'),
        ownerAgent.get('/api/admin/skills'),
        ownerAgent.get('/api/admin/sessions'),
        ownerAgent.get('/api/admin/audit-logs'),
        ownerAgent.get('/api/admin/settings'),
      ]);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.totalUsers).toBe(1);
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.data.items[0].role).toBe('owner');
    expect(ledgerRes.status).toBe(200);
    expect(skillsRes.status).toBe(200);
    expect(sessionsRes.status).toBe(200);
    expect(auditRes.status).toBe(200);
    expect(settingsRes.status).toBe(200);

    const detailRes = await ownerAgent.get(`/api/admin/users/${owners[0]._id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.user.role).toBe('owner');

    // Normal user cannot register with role=owner -> 400 VALIDATION_ERROR
    const guestAgent = request.agent(app);
    const guestCsrf = (await guestAgent.get('/api/auth/csrf')).body.data.csrfToken;
    const rogueReg = await guestAgent
      .post('/api/auth/register')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', guestCsrf)
      .send({
        name: 'Attacker',
        email: 'attacker_owner@example.com',
        password: 'StrongPassword!99',
        role: 'owner',
      });
    expect(rogueReg.status).toBe(400);

    // Normal user cannot access /api/admin/* -> 403 FORBIDDEN
    const normalUser = await createVerifiedAgent({ name: 'Normal', email: 'norm_own@example.com' });
    const normalAdminRes = await normalUser.agent.get('/api/admin/reports');
    expect(normalAdminRes.status).toBe(403);

    // Admin cannot suspend the Owner -> 403 FORBIDDEN
    const adminUser = await createVerifiedAgent({ name: 'Admin', email: 'adm_own@example.com' });
    await User.updateOne({ _id: adminUser.user.id }, { $set: { role: 'admin' } });

    const suspendOwner = await adminUser.agent
      .post(`/api/admin/users/${owners[0]._id}/suspend`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', adminUser.csrfToken)
      .send({ reason: 'Attempt to suspend permanent owner' });
    expect(suspendOwner.status).toBe(403);

    // Owner cannot delete own permanent account via DELETE /users/me -> 403
    const deleteOwner = await ownerAgent
      .delete('/api/users/me')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', ownerCsrf)
      .send({ password: env.OWNER_PASSWORD });
    expect(deleteOwner.status).toBe(403);
  });
});
