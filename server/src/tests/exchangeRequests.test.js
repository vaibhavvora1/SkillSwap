import { app } from '../app.js';
import { env } from '../config/env.js';
import { SkillExchangeRequest } from '../modules/exchangeRequests/exchangeRequest.model.js';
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

async function createOffering(user, skillName, category = 'Development') {
  const res = await user.agent
    .post('/api/skills')
    .set('Origin', env.CLIENT_URL)
    .set('X-CSRF-Token', user.csrfToken)
    .send({
      skillName,
      category,
      description: `Hands-on mentoring for ${skillName} with practical exercises.`,
      experienceLevel: 'Advanced',
      teachingExperience: '1–3 years',
      preferredFormat: 'Online',
      availableDays: ['Monday', 'Wednesday'],
      timeSlots: ['Evening'],
      sessionDuration: '1 hour',
      exchangeWant: 'UI/UX Design',
    });
  expect(res.status).toBe(201);
  return res.body.data.skill;
}

describe('POST /api/exchange-requests & Lifecycle', () => {
  it('creates an exchange request, prevents duplicates/self-requests, lists incoming & outgoing, and accepts into a conversation', async () => {
    const userA = await createVerifiedAgent({ name: 'User A', email: 'ex_a@example.com' });
    const userB = await createVerifiedAgent({ name: 'User B', email: 'ex_b@example.com' });

    const skillA = await createOffering(userA, 'Node.js', 'Development');
    const skillB = await createOffering(userB, 'Figma', 'Design');

    // Invalid ObjectId -> 400 VALIDATION_ERROR
    const badIdRes = await userA.agent
      .post('/api/exchange-requests')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({
        contextSkillId: 'not-an-id',
        requestedSkillId: skillB.id,
        offeredSkillId: skillA.id,
        requestType: 'want_to_learn',
      });
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');

    // Self-request -> 400 INVALID_ACTION
    const selfRes = await userA.agent
      .post('/api/exchange-requests')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({
        contextSkillId: skillA.id,
        requestedSkillId: skillA.id,
        offeredSkillId: skillA.id,
        requestType: 'want_to_learn',
      });
    expect(selfRes.status).toBe(400);

    // User A requests User B's Figma skill in exchange for Node.js -> 201 Created
    const createRes = await userA.agent
      .post('/api/exchange-requests')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({
        contextSkillId: skillB.id,
        requestedSkillId: skillB.id,
        offeredSkillId: skillA.id,
        requestType: 'want_to_learn',
        message: 'Would love to swap Node.js mentoring for Figma basics!',
      });
    expect(createRes.status).toBe(201);
    const reqId = createRes.body.data.request.id;
    expect(createRes.body.data.request.status).toBe('pending');

    // Verify persisted in MongoDB
    const stored = await SkillExchangeRequest.findById(reqId).lean();
    expect(stored).toBeTruthy();
    expect(String(stored.senderId)).toBe(userA.user.id);
    expect(String(stored.receiverId)).toBe(userB.user.id);

    // Duplicate pending request -> 409 CONFLICT
    const dupRes = await userA.agent
      .post('/api/exchange-requests')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({
        contextSkillId: skillB.id,
        requestedSkillId: skillB.id,
        offeredSkillId: skillA.id,
        requestType: 'want_to_learn',
      });
    expect(dupRes.status).toBe(409);

    // User B sees incoming request
    const receivedRes = await userB.agent.get('/api/exchange-requests/received');
    expect(receivedRes.status).toBe(200);
    expect(receivedRes.body.data.items).toHaveLength(1);
    expect(receivedRes.body.data.items[0].id).toBe(reqId);

    // User A sees outgoing request
    const sentRes = await userA.agent.get('/api/exchange-requests/sent');
    expect(sentRes.status).toBe(200);
    expect(sentRes.body.data.items).toHaveLength(1);
    expect(sentRes.body.data.items[0].id).toBe(reqId);

    // User B accepts -> creates conversation
    const acceptRes = await userB.agent
      .post(`/api/exchange-requests/${reqId}/accept`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userB.csrfToken);
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.request.status).toBe('accepted');
    expect(acceptRes.body.data.conversationId).toBeTruthy();
  });
});
