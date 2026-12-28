import { env } from '../config/env.js';
import { matchFeedCache } from '../modules/matching/matching.service.js';
import { clearSkillsCache } from '../modules/skills/skill.service.js';
import { Skill } from '../modules/skills/skill.taxonomy.model.js';
import { User } from '../modules/users/user.model.js';
import { clearTestDB, createAuthedAgent, createVerifiedAgent, startTestDB, stopTestDB } from './testHelper.js';
import { app } from '../app.js';

beforeAll(async () => {
  app.set('testSkipRateLimit', true);
  await startTestDB();
});

afterAll(async () => {
  await stopTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  matchFeedCache.clear();
  clearSkillsCache();
});

async function setSkills(agent, csrfToken, offered = [], wanted = []) {
  const res = await agent
    .put('/api/users/me/profile/skills')
    .set('Origin', env.CLIENT_URL)
    .set('X-CSRF-Token', csrfToken)
    .send({ offered, wanted });
  expect(res.status).toBe(200);
}

describe('GET /api/matches', () => {
  it('excludes self, blocked users (both directions), unverified and inactive users, requires wanted skills, ranks mutual swaps higher, returns public DTOs only, and supports pagination', async () => {
    const [react, figma, python] = await Skill.create([
      { name: 'React', slug: 'react', aliases: [], category: 'Programming', status: 'approved' },
      { name: 'Figma', slug: 'figma', aliases: [], category: 'Design', status: 'approved' },
      { name: 'Python', slug: 'python', aliases: [], category: 'Programming', status: 'approved' },
    ]);

    const me = await createVerifiedAgent({ name: 'Me User', email: 'me_match@example.com' });

    // No wanted skills yet -> empty
    const emptyRes = await me.agent.get('/api/matches');
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.data.items).toEqual([]);

    // Me teaches Python, wants React
    await setSkills(
      me.agent,
      me.csrfToken,
      [{ skillId: String(python._id), level: 'advanced' }],
      [{ skillId: String(react._id), level: 'beginner' }],
    );

    // One-way match: teaches React, wants Figma (not Python)
    const oneWay = await createVerifiedAgent({ name: 'OneWay', email: 'oneway@example.com' });
    await setSkills(
      oneWay.agent,
      oneWay.csrfToken,
      [{ skillId: String(react._id), level: 'expert' }],
      [{ skillId: String(figma._id), level: 'beginner' }],
    );

    // Mutual swap: teaches React, wants Python -> must rank higher than OneWay
    const mutual = await createVerifiedAgent({ name: 'Mutual', email: 'mutual@example.com' });
    await setSkills(
      mutual.agent,
      mutual.csrfToken,
      [{ skillId: String(react._id), level: 'advanced' }],
      [{ skillId: String(python._id), level: 'beginner' }],
    );

    // Blocked by me
    const blockedByMe = await createVerifiedAgent({ name: 'BlockedByMe', email: 'blocked1@example.com' });
    await setSkills(blockedByMe.agent, blockedByMe.csrfToken, [{ skillId: String(react._id), level: 'advanced' }], []);
    await me.agent
      .post(`/api/users/${blockedByMe.user.id}/block`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', me.csrfToken);

    // Blocked me
    const blockedMe = await createVerifiedAgent({ name: 'BlockedMe', email: 'blocked2@example.com' });
    await setSkills(blockedMe.agent, blockedMe.csrfToken, [{ skillId: String(react._id), level: 'advanced' }], []);
    await blockedMe.agent
      .post(`/api/users/${me.user.id}/block`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', blockedMe.csrfToken);

    // Unverified user
    const unverified = await createAuthedAgent({ name: 'Unverified', email: 'unver_m@example.com' });
    await setSkills(unverified.agent, unverified.csrfToken, [{ skillId: String(react._id), level: 'advanced' }], []);

    // Inactive (>30 days) user
    const inactive = await createVerifiedAgent({ name: 'Inactive', email: 'inactive_m@example.com' });
    await setSkills(inactive.agent, inactive.csrfToken, [{ skillId: String(react._id), level: 'advanced' }], []);
    await User.updateOne({ _id: inactive.user.id }, { $set: { lastActiveAt: new Date(Date.now() - 31 * 86400_000) } });

    const page1 = await me.agent.get('/api/matches?limit=1');
    expect(page1.status).toBe(200);
    expect(page1.body.data.items).toHaveLength(1);
    expect(page1.body.data.items[0].id).toBe(mutual.user.id);
    expect(page1.body.data.nextCursor).toBeTruthy();

    // Public DTO only: no email, blockedUserIds, role, passwordHash
    const dto = page1.body.data.items[0];
    expect(dto.email).toBeUndefined();
    expect(dto.blockedUserIds).toBeUndefined();
    expect(dto.role).toBeUndefined();
    expect(dto.passwordHash).toBeUndefined();

    const page2 = await me.agent.get(`/api/matches?limit=1&cursor=${encodeURIComponent(page1.body.data.nextCursor)}`);
    expect(page2.status).toBe(200);
    expect(page2.body.data.items).toHaveLength(1);
    expect(page2.body.data.items[0].id).toBe(oneWay.user.id);
    expect(page2.body.data.nextCursor).toBeNull();
  });

  it('finds reciprocal matches across custom teaching listings and learning preferences', async () => {
    const alice = await createVerifiedAgent({ name: 'Alice React', email: 'alice_custom_match@example.com' });
    const ben = await createVerifiedAgent({ name: 'Ben Python', email: 'ben_custom_match@example.com' });

    const offering = {
      category: 'Development',
      description: 'A practical, beginner-friendly session with hands-on examples.',
      experienceLevel: 'Advanced',
      teachingExperience: '1–3 years',
      preferredFormat: 'Online',
      availableDays: ['Saturday'],
      timeSlots: ['Afternoon'],
      sessionDuration: '1 hour',
      exchangeWant: 'A reciprocal lesson',
    };
    const saveOffering = async (agent, name) => {
      const response = await agent.agent
        .post('/api/skills')
        .set('Origin', env.CLIENT_URL)
        .set('X-CSRF-Token', agent.csrfToken)
        .send({ ...offering, skillName: name });
      expect(response.status).toBe(201);
    };
    const savePreference = async (agent, name) => {
      const response = await agent.agent
        .post('/api/users/me/learning-preferences')
        .set('Origin', env.CLIENT_URL)
        .set('X-CSRF-Token', agent.csrfToken)
        .send({
          skillName: name,
          category: 'Development',
          currentLevel: 'Beginner',
          goals: `Learn the fundamentals of ${name} through practice.`,
          preferredFormat: 'Online',
          availableDays: ['Saturday'],
          preferredTime: 'Afternoon',
          sessionDuration: '1 hour',
        });
      expect(response.status).toBe(201);
    };

    await saveOffering(alice, 'React');
    await savePreference(alice, 'Python');
    await saveOffering(ben, 'Python');
    await savePreference(ben, 'React');

    const matches = await alice.agent.get('/api/matches');
    expect(matches.status).toBe(200);
    expect(matches.body.data.items).toHaveLength(1);
    expect(matches.body.data.items[0].id).toBe(ben.user.id);
    expect(matches.body.data.items[0].matchReasons).toEqual([
      'Can teach: Python',
      'Wants to learn: React',
    ]);
  });
});
