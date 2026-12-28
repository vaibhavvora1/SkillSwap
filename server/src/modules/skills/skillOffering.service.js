import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { cleanText } from '../../utils/sanitize.js';
import { matchFeedCache } from '../matching/matching.service.js';
import { Profile } from '../users/profile.model.js';
import { User } from '../users/user.model.js';
import { SkillOffering } from './skill.model.js';

const CATEGORIES = [
  'Development',
  'Design',
  'Marketing',
  'Business',
  'Photography',
  'Video Editing',
  'Education',
  'Other',
];

const SORTS = {
  recent: { createdAt: -1, _id: -1 },
  updated: { updatedAt: -1, _id: -1 },
  alphabetical: { skillName: 1, _id: 1 },
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const normalizeSkillName = (value) =>
  cleanText(value).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');

function sanitizeSkillInput(data) {
  const out = {};
  if (data.skillName !== undefined) {
    out.skillName = cleanText(data.skillName);
    out.skillNameKey = normalizeSkillName(data.skillName);
  }
  if (data.category !== undefined) out.category = data.category;
  if (data.description !== undefined) out.description = cleanText(data.description);
  if (data.experienceLevel !== undefined) out.experienceLevel = data.experienceLevel;
  if (data.teachingExperience !== undefined) out.teachingExperience = data.teachingExperience;
  if (data.preferredFormat !== undefined) out.preferredFormat = data.preferredFormat;
  if (data.availableDays !== undefined) out.availableDays = data.availableDays.map(cleanText);
  if (data.timeSlots !== undefined) out.timeSlots = data.timeSlots.map(cleanText);
  if (data.sessionDuration !== undefined) out.sessionDuration = cleanText(data.sessionDuration);
  if (data.exchangeWant !== undefined) out.exchangeWant = cleanText(data.exchangeWant);
  if (data.portfolioUrl !== undefined) out.portfolioUrl = data.portfolioUrl ? data.portfolioUrl.trim() : '';
  return out;
}

function toSkillDto(doc, profile = {}) {
  const user = doc.userId && typeof doc.userId === 'object' ? doc.userId : {};
  return {
    id: String(doc._id),
    userId: String(user._id || doc.userId),
    teacherName: user.name || 'Community Member',
    headline: profile.headline || '',
    avatarUrl: profile.avatarUrl || null,
    skillName: doc.skillName,
    category: doc.category,
    description: doc.description,
    experienceLevel: doc.experienceLevel,
    teachingExperience: doc.teachingExperience,
    preferredFormat: doc.preferredFormat === 'In Person' ? 'Offline' : doc.preferredFormat,
    availableDays: doc.availableDays || [],
    timeSlots: doc.timeSlots || [],
    sessionDuration: doc.sessionDuration,
    exchangeWant: doc.exchangeWant,
    portfolioUrl: doc.portfolioUrl || '',
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function publicPipeline({
  q,
  category,
  experienceLevel,
  format,
  availability,
  ownerId,
  sort,
  page,
  limit,
}) {
  const match = { status: 'active' };
  if (category) match.category = category;
  if (experienceLevel) match.experienceLevel = experienceLevel;
  if (availability) match.availableDays = availability;
  if (format) {
    match.preferredFormat = format === 'Offline' || format === 'In Person'
      ? { $in: ['Offline', 'In Person'] }
      : format;
  }
  if (ownerId) match.userId = new mongoose.Types.ObjectId(ownerId);

  const pipeline = [
    { $match: match },
    {
      $lookup: {
        from: User.collection.name,
        localField: 'userId',
        foreignField: '_id',
        as: 'owner',
      },
    },
    { $unwind: '$owner' },
    { $match: { 'owner.status': 'active' } },
    {
      $lookup: {
        from: Profile.collection.name,
        localField: 'userId',
        foreignField: 'userId',
        as: 'profile',
      },
    },
    { $unwind: { path: '$profile', preserveNullAndEmptyArrays: true } },
    {
      $match: {
        $expr: { $ne: [{ $ifNull: ['$profile.isPublic', true] }, false] },
      },
    },
  ];

  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    pipeline.push({
      $match: {
        $or: [
          { skillName: pattern },
          { category: pattern },
          { description: pattern },
          { 'owner.name': pattern },
        ],
      },
    });
  }

  pipeline.push({
    $facet: {
      items: [
        { $sort: SORTS[sort] || SORTS.recent },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        {
          $project: {
            id: { $toString: '$_id' },
            userId: { $toString: '$userId' },
            teacherName: '$owner.name',
            headline: { $ifNull: ['$profile.headline', ''] },
            avatarUrl: { $ifNull: ['$profile.avatarUrl', null] },
            skillName: 1,
            category: 1,
            description: 1,
            experienceLevel: 1,
            teachingExperience: 1,
            preferredFormat: {
              $cond: [{ $eq: ['$preferredFormat', 'In Person'] }, 'Offline', '$preferredFormat'],
            },
            availableDays: 1,
            timeSlots: 1,
            sessionDuration: 1,
            exchangeWant: 1,
            portfolioUrl: 1,
            createdAt: 1,
            updatedAt: 1,
          },
        },
      ],
      total: [{ $count: 'value' }],
      categories: [{ $group: { _id: '$category' } }, { $sort: { _id: 1 } }],
    },
  });
  return pipeline;
}

export async function listPublicSkills(filters) {
  const rows = await SkillOffering.aggregate(publicPipeline(filters));
  const result = rows[0] || { items: [], total: [], categories: [] };
  const total = result.total[0]?.value || 0;
  const pages = Math.ceil(total / filters.limit);
  return {
    items: result.items,
    skills: result.items,
    total,
    page: filters.page,
    limit: filters.limit,
    pages,
    nextPage: filters.page < pages ? filters.page + 1 : null,
    categories: result.categories.map((row) => row._id),
  };
}

export async function listMySkills(userId) {
  const docs = await SkillOffering.find({ userId, status: 'active' })
    .populate('userId', 'name')
    .sort({ createdAt: -1, _id: -1 })
    .lean();
  const profile = await Profile.findOne({ userId }).select('headline avatarUrl').lean();
  return docs.map((doc) => toSkillDto(doc, profile));
}

async function assertUniqueSkill(userId, skillNameKey, excludedId) {
  const filter = { userId, status: 'active' };
  if (excludedId) filter._id = mongoose.trusted({ $ne: excludedId });
  const existing = await SkillOffering.find(filter).select('skillName skillNameKey').lean();
  if (
    existing.some(
      (listing) => (listing.skillNameKey || normalizeSkillName(listing.skillName)) === skillNameKey,
    )
  ) {
    throw new AppError('CONFLICT', 409, [], 'You already have an active listing for this skill');
  }
}

function isDuplicateKey(err) {
  return err?.code === 11000;
}

export async function createSkill(userId, body) {
  const cleanInput = sanitizeSkillInput(body);
  await assertUniqueSkill(userId, cleanInput.skillNameKey);
  try {
    const created = await SkillOffering.create({ userId, ...cleanInput });
    await created.populate('userId', 'name');
    const profile = await Profile.findOne({ userId }).select('headline avatarUrl').lean();
    matchFeedCache.clear();
    return toSkillDto(created.toObject(), profile);
  } catch (err) {
    if (isDuplicateKey(err)) {
      throw new AppError('CONFLICT', 409, [], 'You already have an active listing for this skill');
    }
    throw err;
  }
}

export async function updateMySkill(skillId, userId, body) {
  const existing = await SkillOffering.findOne({ _id: skillId, userId, status: 'active' }).lean();
  if (!existing) throw new AppError('NOT_FOUND', 404, [], 'Skill listing not found');
  const cleanInput = sanitizeSkillInput(body);
  if (cleanInput.skillNameKey) await assertUniqueSkill(userId, cleanInput.skillNameKey, skillId);

  try {
    const updated = await SkillOffering.findOneAndUpdate(
      { _id: skillId, userId, status: 'active' },
      { $set: cleanInput },
      { returnDocument: 'after', runValidators: true },
    )
      .populate('userId', 'name')
      .lean();
    const profile = await Profile.findOne({ userId }).select('headline avatarUrl').lean();
    matchFeedCache.clear();
    return toSkillDto(updated, profile);
  } catch (err) {
    if (isDuplicateKey(err)) {
      throw new AppError('CONFLICT', 409, [], 'You already have an active listing for this skill');
    }
    throw err;
  }
}

export async function deleteMySkill(skillId, userId) {
  const deleted = await SkillOffering.findOneAndUpdate(
    { _id: skillId, userId, status: 'active' },
    { $set: { status: 'archived' } },
    { returnDocument: 'after' },
  ).lean();
  if (!deleted) throw new AppError('NOT_FOUND', 404, [], 'Skill listing not found');
  matchFeedCache.clear();
}

export async function findMatchingSkillOfferings(skillName, category) {
  const query = { q: skillName, category, page: 1, limit: 12, sort: 'recent' };
  const result = await listPublicSkills(query);
  return result.items;
}

export { CATEGORIES };
