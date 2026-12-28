import mongoose from 'mongoose';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { Review } from '../modules/reviews/review.model.js';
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

async function createSettledSession(teacher, learner) {
  const skillId = String(new mongoose.Types.ObjectId());
  const createRes = await learner.agent
    .post('/api/sessions')
    .set('Origin', env.CLIENT_URL)
    .set('X-CSRF-Token', learner.csrfToken)
    .set('Idempotency-Key', `rev-sess-${Date.now()}-${Math.random()}`)
    .send({
      teacherId: teacher.user.id,
      skillId,
      startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      durationMin: 60,
    });
  expect(createRes.status).toBe(201);
  const sessionId = createRes.body.data.session._id;

  await teacher.agent
    .post(`/api/sessions/${sessionId}/accept`)
    .set('Origin', env.CLIENT_URL)
    .set('X-CSRF-Token', teacher.csrfToken)
    .send({});
  await teacher.agent
    .post(`/api/sessions/${sessionId}/confirm`)
    .set('Origin', env.CLIENT_URL)
    .set('X-CSRF-Token', teacher.csrfToken);
  await learner.agent
    .post(`/api/sessions/${sessionId}/confirm`)
    .set('Origin', env.CLIENT_URL)
    .set('X-CSRF-Token', learner.csrfToken);

  return sessionId;
}

describe('Reviews API', () => {
  it('enforces participant-only access, completed/settled status, one review per person, rating 1-5, and visibility after both submit or 7 days pass', async () => {
    const teacher = await createVerifiedAgent({ name: 'Teacher R', email: 'teach_rev@example.com' });
    const learner = await createVerifiedAgent({ name: 'Learner R', email: 'learn_rev@example.com' });
    const outsider = await createVerifiedAgent({ name: 'Outsider R', email: 'out_rev@example.com' });

    // Requested session cannot be reviewed yet
    const pendingSess = await learner.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .set('Idempotency-Key', 'rev-pending-1')
      .send({
        teacherId: teacher.user.id,
        skillId: String(new mongoose.Types.ObjectId()),
        startsAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        durationMin: 30,
      });
    const pendingId = pendingSess.body.data.session._id;

    const earlyRev = await learner.agent
      .post(`/api/sessions/${pendingId}/reviews`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .send({ rating: 5, comment: 'Too early' });
    expect(earlyRev.status).toBe(409);

    const sessionId = await createSettledSession(teacher, learner);

    // Non-participant gets 404 on POST and GET
    const outPost = await outsider.agent
      .post(`/api/sessions/${sessionId}/reviews`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', outsider.csrfToken)
      .send({ rating: 5 });
    expect(outPost.status).toBe(404);

    const outGet = await outsider.agent.get(`/api/sessions/${sessionId}/reviews`);
    expect(outGet.status).toBe(404);

    // Invalid rating rejected (400)
    const badRating = await learner.agent
      .post(`/api/sessions/${sessionId}/reviews`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .send({ rating: 6 });
    expect(badRating.status).toBe(400);

    // Learner submits review -> hidden from teacher until teacher submits or 7 days pass
    const lRev = await learner.agent
      .post(`/api/sessions/${sessionId}/reviews`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .send({ rating: 5, tags: ['clear'], comment: 'Great teacher' });
    expect(lRev.status).toBe(201);
    expect(lRev.body.data.review.visible).toBe(false);

    // Duplicate review by learner -> 409
    const dupRev = await learner.agent
      .post(`/api/sessions/${sessionId}/reviews`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .send({ rating: 4 });
    expect(dupRev.status).toBe(409);

    // Teacher cannot see learner review yet, profile reviews also hidden
    const tListBefore = await teacher.agent.get(`/api/sessions/${sessionId}/reviews`);
    expect(tListBefore.status).toBe(200);
    expect(tListBefore.body.data.reviews).toHaveLength(0);

    const profBefore = await outsider.agent.get(`/api/profiles/${teacher.user.id}/reviews`);
    expect(profBefore.status).toBe(200);
    expect(profBefore.body.data.reviews).toHaveLength(0);

    // Teacher submits -> both become visible
    const tRev = await teacher.agent
      .post(`/api/sessions/${sessionId}/reviews`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', teacher.csrfToken)
      .send({ rating: 4, tags: ['punctual'], comment: 'Focused learner' });
    expect(tRev.status).toBe(201);
    expect(tRev.body.data.review.visible).toBe(true);

    const tListAfter = await teacher.agent.get(`/api/sessions/${sessionId}/reviews`);
    expect(tListAfter.body.data.reviews).toHaveLength(2);

    // 7-day visibility rule even when only one party reviewed
    const session2Id = await createSettledSession(teacher, learner);
    await learner.agent
      .post(`/api/sessions/${session2Id}/reviews`)
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', learner.csrfToken)
      .send({ rating: 5, comment: 'Old review' });

    await Review.collection.updateOne(
      {
        sessionId: new mongoose.Types.ObjectId(session2Id),
        reviewerId: new mongoose.Types.ObjectId(learner.user.id),
      },
      { $set: { createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) } },
    );

    const tList7d = await teacher.agent.get(`/api/sessions/${session2Id}/reviews`);
    expect(tList7d.status).toBe(200);
    expect(tList7d.body.data.reviews).toHaveLength(1);

    const prof7d = await outsider.agent.get(`/api/profiles/${teacher.user.id}/reviews`);
    expect(prof7d.body.data.reviews).toHaveLength(2);
  });
});
