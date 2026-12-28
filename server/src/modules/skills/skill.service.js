import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { cleanText } from '../../utils/sanitize.js';
import { Profile } from '../users/profile.model.js';
import { User } from '../users/user.model.js';
import { Skill } from './skill.taxonomy.model.js';

const TAXONOMY_TTL_MS = 60 * 60 * 1000;
let taxonomyCache = { at: 0, list: [] };

export function clearSkillsCache() {
  taxonomyCache = { at: 0, list: [] };
}

export async function getApprovedSkills() {
  if (Date.now() - taxonomyCache.at > TAXONOMY_TTL_MS || taxonomyCache.list.length === 0) {
    const list = await Skill.find({ status: 'approved' })
      .select('name aliases category')
      .sort('category name')
      .lean();
    taxonomyCache = { at: Date.now(), list };
  }
  return taxonomyCache.list;
}

// In-memory search on purpose: taxonomy is small and no user input reaches a DB query.
export async function searchApprovedSkills(q = '', limit = 15) {
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 15));
  const needle = String(q).trim().toLowerCase();
  const all = await getApprovedSkills();
  const hits = needle
    ? all.filter((s) =>
        [s.name, ...(s.aliases || [])].some((n) => String(n).toLowerCase().includes(needle)),
      )
    : all;
  return hits.slice(0, safeLimit).map((s) => ({
    id: String(s._id),
    name: s.name,
    category: s.category,
  }));
}

function slugify(s) {
  return s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export async function suggestSkill(userId, { name, category }) {
  const cleanedName = cleanText(name);
  const slug = slugify(cleanedName);
  const normalized = cleanedName.toLowerCase();

  const existing = await Skill.findOne({
    $or: [{ slug }, { name: new RegExp(`^${normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }],
  }).lean();

  if (existing) {
    throw new AppError('CONFLICT', 409, [], 'Skill already exists');
  }

  const allApproved = await getApprovedSkills();
  const aliasMatch = allApproved.some((s) =>
    [s.name, ...(s.aliases || [])].some((a) => String(a).toLowerCase() === normalized),
  );
  if (aliasMatch) {
    throw new AppError('CONFLICT', 409, [], 'Skill or alias already exists');
  }

  const created = await Skill.create({
    name: cleanedName,
    slug,
    category: category ? cleanText(category) : 'Other',
    status: 'pending',
    suggestedBy: userId,
  });

  return { id: String(created._id), status: created.status };
}

export async function getApprovedSkillById(skillId) {
  const skill = await Skill.findOne({ _id: skillId, status: 'approved' })
    .select('name slug aliases category')
    .lean();
  if (!skill) {
    throw new AppError('NOT_FOUND', 404, [], 'Skill not found');
  }
  const teacherCount = await Profile.countDocuments({
    offeredSkillIds: skill._id,
    isPublic: mongoose.trusted({ $ne: false }),
  });
  return {
    id: String(skill._id),
    name: skill.name,
    slug: skill.slug,
    aliases: skill.aliases || [],
    category: skill.category,
    teacherCount,
  };
}

export async function listSkillTeachers(skillId, requesterId, { limit = 20, cursor } = {}) {
  const skill = await Skill.findOne({ _id: skillId, status: 'approved' }).select('_id').lean();
  if (!skill) {
    throw new AppError('NOT_FOUND', 404, [], 'Skill not found');
  }

  const [meUser, myProfile] = await Promise.all([
    User.findById(requesterId).select('blockedUserIds').lean(),
    Profile.findOne({ userId: requesterId }).select('offeredSkillIds').lean(),
  ]);

  const myBlocked = new Set((meUser?.blockedUserIds || []).map(String));
  const myOfferedSet = new Set((myProfile?.offeredSkillIds || []).map(String));
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const candidates = await Profile.find({
    offeredSkillIds: skill._id,
    isPublic: mongoose.trusted({ $ne: false }),
    userId: mongoose.trusted({ $ne: new mongoose.Types.ObjectId(requesterId) }),
  })
    .select('userId headline avatarUrl timezone offered wantedSkillIds stats')
    .limit(200)
    .lean();

  if (candidates.length === 0) {
    return { items: [], nextCursor: null };
  }

  const candidateIds = candidates.map((c) => c.userId);
  const users = await User.find({
    _id: mongoose.trusted({ $in: candidateIds }),
    status: 'active',
    emailVerified: true,
    lastActiveAt: mongoose.trusted({ $gte: thirtyDaysAgo }),
  })
    .select('name blockedUserIds')
    .lean();

  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const scored = [];

  for (const prof of candidates) {
    const uid = String(prof.userId);
    const u = userMap.get(uid);
    if (!u) continue;
    if (myBlocked.has(uid)) continue;
    if ((u.blockedUserIds || []).some((id) => String(id) === String(requesterId))) continue;

    const offeredEntry = (prof.offered || []).find((o) => String(o.skillId) === String(skill._id));
    if (!offeredEntry) continue;

    const mutual = (prof.wantedSkillIds || []).some((id) => myOfferedSet.has(String(id)));
    const ratingCount = prof.stats?.ratingCount || 0;
    const ratingAvg = prof.stats?.ratingAvg || 0;
    const bayesian = (5 * 4.2 + ratingAvg * ratingCount) / (5 + ratingCount);
    const responsiveness = prof.stats?.medianResponseMin
      ? Math.max(0, 1 - Math.min(prof.stats.medianResponseMin, 1440) / 1440)
      : 0.5;

    const score = (mutual ? 40 : 0) + (bayesian / 5) * 40 + responsiveness * 20;

    scored.push({
      score,
      dto: {
        userId: uid,
        name: u.name,
        headline: prof.headline ?? '',
        avatarUrl: prof.avatarUrl ?? null,
        level: offeredEntry.level ?? 'intermediate',
        note: offeredEntry.note ?? '',
        ratingAvg,
        ratingCount,
        sessionsTaught: prof.stats?.sessionsTaught ?? 0,
        medianResponseMin: prof.stats?.medianResponseMin ?? null,
        timezone: prof.timezone ?? 'Asia/Kolkata',
        mutual,
      },
    });
  }

  scored.sort((a, b) => b.score - a.score || a.dto.userId.localeCompare(b.dto.userId));

  let offset = 0;
  if (cursor) {
    const decoded = Number(Buffer.from(String(cursor), 'base64url').toString('utf8'));
    if (Number.isInteger(decoded) && decoded >= 0) offset = decoded;
  }

  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const slice = scored.slice(offset, offset + safeLimit).map((x) => x.dto);
  const nextOffset = offset + slice.length;
  const nextCursor = nextOffset < scored.length ? Buffer.from(String(nextOffset)).toString('base64url') : null;

  return { items: slice, nextCursor };
}
