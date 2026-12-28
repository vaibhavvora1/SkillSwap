import http from 'node:http';
import { io as ioClient } from 'socket.io-client';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { attachSocketServer } from '../modules/chat/chat.socket.js';
import { clearSkillsCache } from '../modules/skills/skill.service.js';
import { Skill } from '../modules/skills/skill.taxonomy.model.js';
import { User } from '../modules/users/user.model.js';
import { LedgerEntry } from '../modules/wallet/ledger.model.js';
import { Wallet } from '../modules/wallet/wallet.model.js';
import { clearTestDB, createAuthedAgent, createVerifiedAgent, startTestDB, stopTestDB } from './testHelper.js';

let server;
let io;
let baseUrl;

beforeAll(async () => {
  app.set('testSkipRateLimit', true);
  await startTestDB();
  server = http.createServer(app);
  io = attachSocketServer(server);
  app.set('io', io);
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  io?.close();
  await new Promise((resolve) => server?.close(resolve));
  await stopTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  clearSkillsCache();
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

describe('Skill Exchange, Teacher Ranking, Chat & Public Stats', () => {
  it('serves /api/public/stats, /api/skills/:id, ranked /teachers DTOs, session creation with first message, enriched conversations, and two-client live socket chat', async () => {
    const [react, python] = await Skill.create([
      { name: 'React', slug: 'react', aliases: ['ReactJS'], category: 'Programming', status: 'approved' },
      { name: 'Python', slug: 'python', aliases: [], category: 'Programming', status: 'approved' },
    ]);

    const learner = await createVerifiedAgent({ name: 'Learner A', email: 'la_sx@example.com' });
    const mutual = await createVerifiedAgent({ name: 'Mutual T', email: 'mt_sx@example.com' });
    const oneWay = await createVerifiedAgent({ name: 'OneWay T', email: 'ow_sx@example.com' });
    const blocked = await createVerifiedAgent({ name: 'Blocked T', email: 'bt_sx@example.com' });
    const unverified = await createAuthedAgent({ name: 'Unver T', email: 'ut_sx@example.com' });

    // Set skills
    const setSkills = (u, offered, wanted) =>
      u.agent
        .put('/api/users/me/profile/skills')
        .set('Origin', env.CLIENT_URL)
        .set('X-CSRF-Token', u.csrfToken)
        .send({ offered, wanted });

    await setSkills(learner, [{ skillId: String(python._id), level: 'advanced' }], [{ skillId: String(react._id), level: 'beginner' }]);
    await setSkills(mutual, [{ skillId: String(react._id), level: 'expert', note: 'Hooks pro' }], [{ skillId: String(python._id), level: 'beginner' }]);
    await setSkills(oneWay, [{ skillId: String(react._id), level: 'advanced' }], []);
    await setSkills(blocked, [{ skillId: String(react._id), level: 'advanced' }], []);
    await setSkills(unverified, [{ skillId: String(react._id), level: 'advanced' }], []);

    // Block in reverse direction
    await blocked.agent
      .post(`/api/users/${learner.user.id}/block`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', blocked.csrfToken);

    // Public stats endpoint
    const statsRes = await learner.agent.get('/api/public/stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.skills).toBe(2);
    expect(statsRes.body.data.users).toBe(5);

    // Skill detail
    const detailRes = await learner.agent.get(`/api/skills/${react._id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.skill.name).toBe('React');

    // Teachers list: excludes self, blocked, unverified; mutual ranks first; cursor paging
    const tPage1 = await learner.agent.get(`/api/skills/${react._id}/teachers?limit=1`);
    expect(tPage1.status).toBe(200);
    expect(tPage1.body.data.items).toHaveLength(1);
    expect(tPage1.body.data.items[0].userId).toBe(mutual.user.id);
    expect(tPage1.body.data.items[0].mutual).toBe(true);
    expect(tPage1.body.data.items[0].email).toBeUndefined();
    expect(tPage1.body.data.nextCursor).toBeTruthy();

    const tPage2 = await learner.agent.get(
      `/api/skills/${react._id}/teachers?limit=1&cursor=${encodeURIComponent(tPage1.body.data.nextCursor)}`,
    );
    expect(tPage2.status).toBe(200);
    expect(tPage2.body.data.items).toHaveLength(1);
    expect(tPage2.body.data.items[0].userId).toBe(oneWay.user.id);
    expect(tPage2.body.data.nextCursor).toBeNull();

    // Direct request to blocked teacher -> 404
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const blockedReq = await learner.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .set('Idempotency-Key', 'sx-blocked-1')
      .send({ teacherId: blocked.user.id, skillId: String(react._id), startsAt: future, durationMin: 60 });
    expect(blockedReq.status).toBe(404);

    // Past date -> 400
    const pastReq = await learner.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .set('Idempotency-Key', 'sx-past-1')
      .send({
        teacherId: mutual.user.id,
        skillId: String(react._id),
        startsAt: new Date(Date.now() - 60_000).toISOString(),
        durationMin: 60,
      });
    expect(pastReq.status).toBe(400);

    // Valid request with message -> 201 { session, conversationId } + first message saved
    const reqRes = await learner.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .set('Idempotency-Key', 'sx-ok-1')
      .send({
        teacherId: mutual.user.id,
        skillId: String(react._id),
        startsAt: future,
        durationMin: 60,
        message: 'Hi! Would love to learn React hooks.',
      });
    expect(reqRes.status).toBe(201);
    const convId = reqRes.body.data.conversationId;
    expect(convId).toBeTruthy();

    // Duplicate open request (different Idempotency-Key) -> 409 CONFLICT
    const dupOpen = await learner.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .set('Idempotency-Key', 'sx-ok-2')
      .send({ teacherId: mutual.user.id, skillId: String(react._id), startsAt: future, durationMin: 60 });
    expect(dupOpen.status).toBe(409);

    // Enriched conversations for teacher shows unread: 1 and otherUser
    const convList = await mutual.agent.get('/api/conversations');
    expect(convList.status).toBe(200);
    const tConv = convList.body.data.items.find((c) => c.id === convId);
    expect(tConv).toBeTruthy();
    expect(tConv.otherUser.id).toBe(learner.user.id);
    expect(tConv.unread).toBe(1);
    expect(tConv.session.status).toBe('requested');

    // Two-client live socket test
    const cookieA = learner.regRes.headers['set-cookie'].find((c) => c.startsWith('sa_access=')).split(';')[0];
    const cookieB = mutual.regRes.headers['set-cookie'].find((c) => c.startsWith('sa_access=')).split(';')[0];

    const sockA = ioClient(baseUrl, { extraHeaders: { Origin: env.CLIENT_URL, Cookie: cookieA }, transports: ['websocket'] });
    const sockB = ioClient(baseUrl, { extraHeaders: { Origin: env.CLIENT_URL, Cookie: cookieB }, transports: ['websocket'] });

    try {
      await Promise.all([
        new Promise((res, rej) => { sockA.once('connect', res); sockA.once('connect_error', rej); }),
        new Promise((res, rej) => { sockB.once('connect', res); sockB.once('connect_error', rej); }),
      ]);

      await Promise.all([
        new Promise((res) => sockA.emit('chat:join', { conversationId: convId }, res)),
        new Promise((res) => sockB.emit('chat:join', { conversationId: convId }, res)),
      ]);

      const received = new Promise((resolve) => {
        sockB.once('chat:message', (payload) => resolve(payload.message));
      });

      await new Promise((resolve) => {
        sockA.emit(
          'chat:message',
          { conversationId: convId, text: 'See you soon!', senderId: mutual.user.id },
          resolve,
        );
      });

      const msg = await received;
      expect(msg.text).toBe('See you soon!');
      expect(String(msg.senderId)).toBe(learner.user.id); // Spoofed senderId ignored!
    } finally {
      sockA.disconnect();
      sockB.disconnect();
    }

    await assertWalletInvariant(learner.user.id);
    await assertWalletInvariant(mutual.user.id);

    // Ensure inactive check works without unused import warning
    expect(await User.countDocuments({ _id: unverified.user.id })).toBe(1);
  });
});
