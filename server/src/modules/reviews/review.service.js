import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { cleanText } from '../../utils/sanitize.js';
import { Session } from '../sessions/session.model.js';
import { Profile } from '../users/profile.model.js';
import { Review } from './review.model.js';

function toReviewDto(doc) {
  return {
    id: String(doc._id),
    sessionId: String(doc.sessionId),
    reviewerId: String(doc.reviewerId),
    revieweeId: String(doc.revieweeId),
    rating: doc.rating,
    tags: doc.tags ?? [],
    comment: doc.comment ?? '',
    visible: Boolean(doc.visible),
    createdAt: doc.createdAt,
  };
}

export async function createReview(sessionId, userId, { rating, tags = [], comment }) {
  const session = await Session.findOne({
    _id: sessionId,
    $or: [{ teacherId: userId }, { learnerId: userId }],
  }).lean();

  if (!session) throw new AppError('NOT_FOUND', 404, [], 'Session not found');
  if (!['completed', 'settled'].includes(session.status)) {
    throw new AppError('INVALID_TRANSITION', 409, [], 'Session must be completed before reviewing');
  }

  const revieweeId =
    String(session.teacherId) === String(userId) ? session.learnerId : session.teacherId;

  const existing = await Review.findOne({ sessionId, reviewerId: userId }).lean();
  if (existing) {
    throw new AppError('CONFLICT', 409, [], 'You have already reviewed this session');
  }

  const otherReview = await Review.findOne({ sessionId, reviewerId: revieweeId });
  const visible = Boolean(otherReview);

  const created = await Review.create({
    sessionId,
    reviewerId: userId,
    revieweeId,
    rating,
    tags: tags.map(cleanText),
    comment: comment ? cleanText(comment) : undefined,
    visible,
  });

  if (otherReview) {
    await Review.updateOne({ _id: otherReview._id }, { $set: { visible: true } });
  }

  const agg = await Review.aggregate([
    { $match: { revieweeId: new mongoose.Types.ObjectId(revieweeId) } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);

  if (agg[0]) {
    await Profile.updateOne(
      { userId: revieweeId },
      {
        $set: {
          'stats.ratingAvg': Math.round(agg[0].avg * 100) / 100,
          'stats.ratingCount': agg[0].count,
        },
      },
    );
  }

  return toReviewDto(created.toObject());
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function isReviewVisible(doc, nowMs = Date.now()) {
  if (doc.visible) return true;
  return nowMs - new Date(doc.createdAt).getTime() >= SEVEN_DAYS_MS;
}

export async function listSessionReviews(sessionId, userId) {
  const session = await Session.findOne({
    _id: sessionId,
    $or: [{ teacherId: userId }, { learnerId: userId }],
  }).lean();
  if (!session) throw new AppError('NOT_FOUND', 404, [], 'Session not found');

  const nowMs = Date.now();
  const docs = await Review.find({ sessionId }).lean();
  return docs
    .filter((r) => String(r.reviewerId) === String(userId) || isReviewVisible(r, nowMs))
    .map(toReviewDto);
}

export async function listProfileReviews(targetUserId) {
  const profile = await Profile.findOne({ userId: targetUserId }).select('isPublic').lean();
  if (profile?.isPublic === false) {
    throw new AppError('NOT_FOUND', 404, [], 'Profile not found');
  }
  const cutoff = new Date(Date.now() - SEVEN_DAYS_MS);
  const docs = await Review.find({
    revieweeId: targetUserId,
    $or: [{ visible: true }, { createdAt: mongoose.trusted({ $lte: cutoff }) }],
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  return docs.map(toReviewDto);
}
