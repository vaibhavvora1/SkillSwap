import mongoose from 'mongoose';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { Notification } from '../modules/notifications/notification.model.js';
import { User } from '../modules/users/user.model.js';
import {
  clearTestDB,
  createAuthedAgent,
  createVerifiedAgent,
  startTestDB,
  stopTestDB,
} from './testHelper.js';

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

describe('Authorization & IDOR Protection', () => {
  it('prevents user A from accessing or modifying user B resources, blocks mass assignment, and returns 400 on malformed IDs', async () => {
    const userA = await createVerifiedAgent({ name: 'User A', email: 'a@example.com' });
    const userB = await createVerifiedAgent({ name: 'User B', email: 'b@example.com' });
    const userC = await createVerifiedAgent({ name: 'User C', email: 'c@example.com' });
    const unverified = await createAuthedAgent({ name: 'Unverified', email: 'u@example.com' });
    const skillId = new mongoose.Types.ObjectId().toString();

    // Unverified user cannot create a session -> 403 EMAIL_NOT_VERIFIED
    const unverifiedSession = await unverified.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', unverified.csrfToken)
      .send({
        teacherId: userC.user.id,
        skillId,
        startsAt: new Date(Date.now() + 86400000).toISOString(),
        durationMin: 60,
      });
    expect(unverifiedSession.status).toBe(403);
    expect(unverifiedSession.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    // User B creates a session with User C as teacher
    const sessionRes = await userB.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userB.csrfToken)
      .send({
        teacherId: userC.user.id,
        skillId,
        startsAt: new Date(Date.now() + 86400000).toISOString(),
        durationMin: 60,
        title: 'Private lesson',
      });

    expect(sessionRes.status).toBe(201);
    const sessionId = sessionRes.body.data.session._id;
    const convId = sessionRes.body.data.conversation._id;

    // User B sends a message in their conversation with User C
    const msgRes = await userB.agent
      .post(`/api/conversations/${convId}/messages`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userB.csrfToken)
      .send({ text: 'Hello C!' });
    expect(msgRes.status).toBe(201);

    // Notification owned by User B
    const notif = await Notification.create({
      userId: userB.user.id,
      type: 'session:requested',
      data: { sessionId },
    });

    // User A (outsider) tries to read B's session, conversation, messages, notification -> 404
    expect((await userA.agent.get(`/api/sessions/${sessionId}`)).status).toBe(404);
    expect((await userA.agent.get(`/api/conversations/${convId}/messages`)).status).toBe(404);
    expect(
      (
        await userA.agent
          .post(`/api/conversations/${convId}/messages`)
          .set('Origin', env.CLIENT_URL)
          .set('X-CSRF-Token', userA.csrfToken)
          .send({ text: 'Intrusion' })
      ).status,
    ).toBe(404);
    expect(
      (
        await userA.agent
          .post(`/api/notifications/${notif._id}/read`)
          .set('Origin', env.CLIENT_URL)
          .set('X-CSRF-Token', userA.csrfToken)
      ).status,
    ).toBe(404);

    // User A cannot accept B's session -> 404
    expect(
      (
        await userA.agent
          .post(`/api/sessions/${sessionId}/accept`)
          .set('Origin', env.CLIENT_URL)
          .set('X-CSRF-Token', userA.csrfToken)
      ).status,
    ).toBe(404);

    // User A cannot set role/balance/emailVerified via mass assignment -> 400
    const massAssignUser = await userA.agent
      .patch('/api/users/me')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ name: 'Hacker', role: 'admin', emailVerified: true, balance: 9999 });
    expect(massAssignUser.status).toBe(400);

    const dbA = await User.findById(userA.user.id).lean();
    expect(dbA.role).toBe('user');
    expect(dbA.emailVerified).toBe(true);

    // Public profile DTO never leaks email, passwordHash, blockedUserIds, or tokens
    const pubB = await userA.agent.get(`/api/profiles/${userB.user.id}`);
    expect(pubB.status).toBe(200);
    expect(pubB.body.data.profile.email).toBeUndefined();
    expect(pubB.body.data.profile.blockedUserIds).toBeUndefined();
    expect(pubB.body.data.profile.passwordHash).toBeUndefined();

    // Malformed IDs return 400
    expect((await userA.agent.get('/api/profiles/not-an-object-id')).status).toBe(400);
    expect((await userA.agent.get('/api/sessions/bad-id')).status).toBe(400);
    expect((await userA.agent.get('/api/conversations/bad-id/messages')).status).toBe(400);

    // Blocked user cannot view blocker's profile -> 404
    const blockRes = await userB.agent
      .post(`/api/users/${userA.user.id}/block`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userB.csrfToken);
    expect(blockRes.status).toBe(200);
    expect((await userA.agent.get(`/api/profiles/${userB.user.id}`)).status).toBe(404);
  });
});
