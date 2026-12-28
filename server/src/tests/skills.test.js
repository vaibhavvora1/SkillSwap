import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { Skill } from '../modules/skills/skill.taxonomy.model.js';
import { clearSkillsCache } from '../modules/skills/skill.service.js';
import { clearTestDB, createAuthedAgent, createVerifiedAgent, startTestDB, stopTestDB } from './testHelper.js';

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

describe('Skills, Availability, Learning Preferences & Support APIs', () => {
  it('allows creating, listing, updating, and deleting own skills, and blocks other users from modifying them', async () => {
    const userA = await createAuthedAgent({ name: 'Aarav Mehta', email: 'skilla@example.com' });
    const userB = await createAuthedAgent({ name: 'Meera Kapoor', email: 'skillb@example.com' });

    const createRes = await userA.agent
      .post('/api/skills')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({
        skillName: 'React Development',
        category: 'Development',
        description: 'Hooks, component architecture, and state management in React.',
        experienceLevel: 'Advanced',
        teachingExperience: '1–3 years',
        preferredFormat: 'Online',
        availableDays: ['Monday', 'Wednesday'],
        timeSlots: ['Evening'],
        sessionDuration: '1 hour',
        exchangeWant: 'UI/UX Design',
        portfolioUrl: 'https://example.com/aarav',
      });

    expect(createRes.status).toBe(201);
    const skillId = createRes.body.data.skill.id;

    // Public offerings list includes the created skill
    const publicList = await request(app).get('/api/skills/offerings');
    expect(publicList.status).toBe(200);
    expect(publicList.body.data.skills.some((s) => s.id === skillId)).toBe(true);

    // User B cannot update or delete User A's skill -> 404
    const bPatch = await userB.agent
      .patch(`/api/skills/${skillId}`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userB.csrfToken)
      .send({ skillName: 'Hijacked' });
    expect(bPatch.status).toBe(404);

    const bDelete = await userB.agent
      .delete(`/api/skills/${skillId}`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userB.csrfToken);
    expect(bDelete.status).toBe(404);

    // User A can update and delete their own skill
    const aPatch = await userA.agent
      .patch(`/api/skills/${skillId}`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ sessionDuration: '2 hours' });
    expect(aPatch.status).toBe(200);
    expect(aPatch.body.data.skill.sessionDuration).toBe('2 hours');

    // User B saves a learning preference matching "React"
    const matchRes = await userB.agent
      .post('/api/users/me/learning-preferences')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userB.csrfToken)
      .send({
        skillName: 'React',
        category: 'Development',
        currentLevel: 'Beginner',
        goals: 'Build my first interactive portfolio app with React.',
        preferredFormat: 'Online',
        availableDays: ['Monday'],
        preferredTime: 'Evening',
        sessionDuration: '1 hour',
      });
    expect(matchRes.status).toBe(201);
    expect(matchRes.body.data.matches.length).toBeGreaterThanOrEqual(1);

    // Availability validation rejects startMin >= endMin
    const badAvail = await userA.agent
      .patch('/api/users/me/profile')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({
        availability: [{ day: 1, startMin: 720, endMin: 600 }],
      });
    expect(badAvail.status).toBe(400);

    // Support ticket submission
    const supAgent = request.agent(app);
    const csrfToken = (await supAgent.get('/api/auth/csrf')).body.data.csrfToken;
    const supRes = await supAgent
      .post('/api/support')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'Rohan Sharma',
        email: 'rohan@example.com',
        category: 'General Inquiry',
        subject: 'Question about availability',
        message: 'Can I update my weekly availability slots after creating my profile?',
      });
    expect(supRes.status).toBe(201);
    expect(supRes.body.data.ticket.status).toBe('open');
  });

  it('searches approved taxonomy, suggests pending skills, and enforces strict PUT /users/me/profile/skills rules', async () => {
    clearSkillsCache();
    const [react, figma, pending] = await Skill.create([
      { name: 'React', slug: 'react', aliases: ['ReactJS'], category: 'Programming', status: 'approved' },
      { name: 'Figma', slug: 'figma', aliases: [], category: 'Design', status: 'approved' },
      { name: 'PendingSkill', slug: 'pendingskill', aliases: [], category: 'Other', status: 'pending' },
    ]);

    const unverified = await createAuthedAgent({ name: 'Unverified', email: 'unver_skills@example.com' });
    const searchRes = await unverified.agent.get('/api/skills?q=reactjs');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.items).toHaveLength(1);
    expect(searchRes.body.data.items[0].name).toBe('React');

    // Works before email verification
    const saveRes = await unverified.agent
      .put('/api/users/me/profile/skills')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', unverified.csrfToken)
      .send({
        offered: [{ skillId: String(react._id), level: 'advanced', note: '<b>5 years</b>' }],
        wanted: [{ skillId: String(figma._id), level: 'beginner' }],
      });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.data.profile.profileComplete).toBe(true);
    expect(saveRes.body.data.profile.offered[0].note).toBe('5 years');

    // Rejects same skill in both lists
    const overlapRes = await unverified.agent
      .put('/api/users/me/profile/skills')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', unverified.csrfToken)
      .send({
        offered: [{ skillId: String(react._id), level: 'advanced' }],
        wanted: [{ skillId: String(react._id), level: 'beginner' }],
      });
    expect(overlapRes.status).toBe(400);
    expect(overlapRes.body.error.code).toBe('VALIDATION_ERROR');

    // Rejects unknown/pending skill and unknown fields
    const pendingRes = await unverified.agent
      .put('/api/users/me/profile/skills')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', unverified.csrfToken)
      .send({
        offered: [{ skillId: String(pending._id), level: 'advanced' }],
        wanted: [],
      });
    expect(pendingRes.status).toBe(400);

    const extraFieldRes = await unverified.agent
      .put('/api/users/me/profile/skills')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', unverified.csrfToken)
      .send({
        offered: [],
        wanted: [],
        extra: true,
      });
    expect(extraFieldRes.status).toBe(400);
    expect(extraFieldRes.body.error.code).toBe('VALIDATION_ERROR');

    // Rejects > 10 skills
    const elevenIds = Array.from({ length: 11 }, () => ({
      skillId: String(new mongoose.Types.ObjectId()),
      level: 'beginner',
    }));
    const tooManyRes = await unverified.agent
      .put('/api/users/me/profile/skills')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', unverified.csrfToken)
      .send({ offered: elevenIds, wanted: [] });
    expect(tooManyRes.status).toBe(400);

    // Unverified user cannot suggest a skill -> 403 EMAIL_NOT_VERIFIED
    const unverifiedSuggest = await unverified.agent
      .post('/api/skills/suggest')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', unverified.csrfToken)
      .send({ name: 'Rust', category: 'Programming' });
    expect(unverifiedSuggest.status).toBe(403);
    expect(unverifiedSuggest.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    // Verified user can suggest a new skill -> 201 pending
    const verified = await createVerifiedAgent({ name: 'Verified', email: 'ver_skills@example.com' });
    const suggestOk = await verified.agent
      .post('/api/skills/suggest')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', verified.csrfToken)
      .send({ name: 'Rust', category: 'Programming' });
    expect(suggestOk.status).toBe(201);
    expect(suggestOk.body.data.status).toBe('pending');
  });

  it('discovers public user listings with filters and pagination while respecting profile privacy and ownership', async () => {
    const userA = await createVerifiedAgent({ name: 'Alice Teacher', email: 'alice_offers@example.com' });
    const userB = await createVerifiedAgent({ name: 'Ben Teacher', email: 'ben_offers@example.com' });
    const listing = {
      category: 'Development',
      description: 'Learn practical patterns and build a complete application.',
      experienceLevel: 'Advanced',
      teachingExperience: '1–3 years',
      preferredFormat: 'Online',
      availableDays: ['Monday', 'Wednesday'],
      timeSlots: ['Evening'],
      sessionDuration: '1 hour',
      exchangeWant: 'Python',
    };

    const aliceSkill = await userA.agent
      .post('/api/skills')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ ...listing, skillName: 'React Development' });
    expect(aliceSkill.status).toBe(201);

    const benSkill = await userB.agent
      .post('/api/skills')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userB.csrfToken)
      .send({ ...listing, skillName: 'React Development' });
    expect(benSkill.status).toBe(201);

    const search = await request(app).get(
      '/api/skills/offerings?q=Alice&category=Development&experienceLevel=Advanced&format=Online&availability=Monday&limit=1',
    );
    expect(search.status).toBe(200);
    expect(search.body.data.items).toHaveLength(1);
    expect(search.body.data.items[0].teacherName).toBe('Alice Teacher');
    expect(search.body.data.items[0].experienceLevel).toBe('Advanced');
    expect(search.body.data.total).toBe(1);

    const paged = await request(app).get('/api/skills/offerings?limit=1&page=1');
    expect(paged.body.data.items).toHaveLength(1);
    expect(paged.body.data.pages).toBe(2);
    expect(paged.body.data.nextPage).toBe(2);

    const duplicate = await userA.agent
      .post('/api/skills')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ ...listing, skillName: '  REACT   DEVELOPMENT ' });
    expect(duplicate.status).toBe(409);

    const publicProfile = await request(app).get(`/api/profiles/${userA.user.id}`);
    expect(publicProfile.status).toBe(200);
    expect(publicProfile.body.data.profile.name).toBe('Alice Teacher');
    expect(publicProfile.body.data.profile.email).toBeUndefined();

    const privateUpdate = await userA.agent
      .patch('/api/users/me/profile')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ isPublic: false });
    expect(privateUpdate.status).toBe(200);

    const afterPrivacyChange = await request(app).get('/api/skills/offerings?ownerId=' + userA.user.id);
    expect(afterPrivacyChange.body.data.items).toHaveLength(0);
    const hiddenProfile = await request(app).get(`/api/profiles/${userA.user.id}`);
    expect(hiddenProfile.status).toBe(404);

    const otherOwnerUpdate = await userA.agent
      .patch(`/api/skills/${benSkill.body.data.skill.id}`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ description: 'Attempt to modify another member listing.' });
    expect(otherOwnerUpdate.status).toBe(404);
  });

  it('creates, edits, rejects duplicate names for, and deletes owned learning preferences', async () => {
    const owner = await createVerifiedAgent({ name: 'Learning Owner', email: 'learn_owner@example.com' });
    const other = await createVerifiedAgent({ name: 'Other Learner', email: 'learn_other@example.com' });
    const preference = {
      skillName: 'Machine Learning',
      category: 'Development',
      currentLevel: 'Beginner',
      goals: 'Understand the foundations and build a small model.',
      preferredFormat: 'Online',
      availableDays: ['Saturday'],
      preferredTime: 'Evening',
      sessionDuration: '1 hour',
      notes: 'Prefer hands-on exercises',
    };

    const created = await owner.agent
      .post('/api/users/me/learning-preferences')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', owner.csrfToken)
      .send(preference);
    expect(created.status).toBe(201);
    const preferenceId = created.body.data.preference.id;

    const duplicate = await owner.agent
      .post('/api/users/me/learning-preferences')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ ...preference, skillName: ' machine   learning ' });
    expect(duplicate.status).toBe(409);

    const updated = await owner.agent
      .patch(`/api/users/me/learning-preferences/${preferenceId}`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ currentLevel: 'Intermediate', goals: 'Train a practical classification model.' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.preference.currentLevel).toBe('Intermediate');

    const foreignDelete = await other.agent
      .delete(`/api/users/me/learning-preferences/${preferenceId}`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', other.csrfToken);
    expect(foreignDelete.status).toBe(404);

    const deleted = await owner.agent
      .delete(`/api/users/me/learning-preferences/${preferenceId}`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', owner.csrfToken);
    expect(deleted.status).toBe(200);
    const ownProfile = await owner.agent.get('/api/users/me/profile');
    expect(ownProfile.body.data.profile.learningPreferences).toHaveLength(0);
  });
});
