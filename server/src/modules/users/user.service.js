import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { cleanText } from '../../utils/sanitize.js';
import { RefreshToken } from '../auth/refreshToken.model.js';
import { matchFeedCache } from '../matching/matching.service.js';
import { Session } from '../sessions/session.model.js';
import { Skill } from '../skills/skill.taxonomy.model.js';
import { SkillOffering } from '../skills/skill.model.js';
import { findMatchingSkillOfferings } from '../skills/skillOffering.service.js';
import * as skillService from '../skills/skill.service.js';
import { Profile } from './profile.model.js';
import { User } from './user.model.js';

function toPrivateUserDto(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
  };
}

function toPublicProfileDto(user, profile) {
  return {
    id: String(user._id),
    name: user.name,
    isPublic: profile?.isPublic !== false,
    headline: profile?.headline ?? '',
    bio: profile?.bio ?? '',
    avatarUrl: profile?.avatarUrl ?? null,
    timezone: profile?.timezone ?? 'Asia/Kolkata',
    languages: profile?.languages ?? [],
    offered: (profile?.offered ?? []).map((skill) => ({
      name: skill.skillId?.name ?? '',
      category: skill.skillId?.category ?? '',
      level: skill.level,
    })),
    wanted: (profile?.wanted ?? []).map((skill) => ({
      name: skill.skillId?.name ?? '',
      category: skill.skillId?.category ?? '',
      level: skill.level,
    })),
    availability: profile?.availability ?? [],
    availabilityMeta: profile?.availabilityMeta ?? { preferredDurationMin: 60, formatPreference: 'Online' },
    learningPreferences: (profile?.learningPreferences ?? []).map((preference) => ({
      skillName: preference.skillName,
      category: preference.category,
      currentLevel: preference.currentLevel,
      goals: preference.goals,
      preferredFormat: preference.preferredFormat,
      availableDays: preference.availableDays ?? [],
      preferredTime: preference.preferredTime,
      sessionDuration: preference.sessionDuration,
      createdAt: preference.createdAt,
      updatedAt: preference.updatedAt,
    })),
    stats: profile?.stats ?? {
      ratingAvg: 0,
      ratingCount: 0,
      sessionsTaught: 0,
      sessionsLearned: 0,
    },
  };
}

export async function getMe(userId) {
  const user = await User.findById(userId)
    .select('name email role status emailVerified createdAt')
    .lean();
  if (!user || user.status !== 'active') {
    throw new AppError('NOT_FOUND', 404, [], 'User not found');
  }
  return toPrivateUserDto(user);
}

export async function updateMe(userId, { name }) {
  const user = await User.findOneAndUpdate(
    { _id: userId, status: 'active' },
    { $set: { name: cleanText(name) } },
    { returnDocument: 'after' },
  )
    .select('name email role status emailVerified createdAt')
    .lean();

  if (!user) throw new AppError('NOT_FOUND', 404, [], 'User not found');
  return toPrivateUserDto(user);
}

export async function deleteMe(userId, password) {
  const user = await User.findOne({ _id: userId, status: 'active' }).select('+passwordHash');
  if (!user) throw new AppError('NOT_FOUND', 404, [], 'User not found');

  if (user.role === 'owner') {
    throw new AppError('FORBIDDEN', 403, [], 'Permanent Owner account cannot be deleted');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError('INVALID_CREDENTIALS', 401, [], 'Email or password is incorrect');
  }

  const openHeld = await Session.exists({
    $or: [{ learnerId: userId }, { teacherId: userId }],
    status: mongoose.trusted({ $in: ['requested', 'scheduled', 'in_progress', 'disputed'] }),
  });

  if (openHeld) {
    throw new AppError(
      'CONFLICT',
      409,
      [],
      'Cannot delete account while sessions with held credits are open',
    );
  }

  await User.updateOne({ _id: userId }, { $set: { status: 'deleted' } });
  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: 'logout_all' } },
  );
}

async function toOwnProfileDto(user, profile) {
  const offered = profile?.offered ?? [];
  const wanted = profile?.wanted ?? [];
  const [allSkills, offeringCount] = await Promise.all([
    skillService.getApprovedSkills(),
    SkillOffering.countDocuments({ userId: user._id, status: 'active' }),
  ]);
  const nameById = new Map(allSkills.map((s) => [String(s._id), s.name]));

  return {
    ...toPublicProfileDto(user, profile),
    learningPreferences: (profile?.learningPreferences ?? []).map((preference) => ({
      id: String(preference._id),
      skillName: preference.skillName,
      category: preference.category,
      currentLevel: preference.currentLevel,
      goals: preference.goals,
      preferredFormat: preference.preferredFormat,
      availableDays: preference.availableDays ?? [],
      preferredTime: preference.preferredTime,
      sessionDuration: preference.sessionDuration,
      notes: preference.notes ?? '',
      createdAt: preference.createdAt,
      updatedAt: preference.updatedAt,
    })),
    offered: offered.map((o) => ({
      skillId: String(o.skillId),
      name: nameById.get(String(o.skillId)) ?? '',
      level: o.level,
      ...(o.note ? { note: o.note } : {}),
    })),
    wanted: wanted.map((w) => ({
      skillId: String(w.skillId),
      name: nameById.get(String(w.skillId)) ?? '',
      level: w.level,
    })),
    profileComplete:
      offered.length + wanted.length + (profile?.learningPreferences?.length ?? 0) + offeringCount > 0,
  };
}
export async function getMyProfile(userId) {
  const [user, profile] = await Promise.all([
    User.findOne({ _id: userId, status: 'active' }).select('name').lean(),
    Profile.findOne({ userId }).lean(),
  ]);
  if (!user) throw new AppError('NOT_FOUND', 404, [], 'Profile not found');
  return toOwnProfileDto(user, profile);
}

export async function replaceProfileSkills(userId, { offered, wanted }) {
  const ids = [...new Set([...offered, ...wanted].map((s) => s.skillId))];
  if (ids.length > 0) {
    const known = await Skill.countDocuments({
      _id: mongoose.trusted({ $in: ids }),
      status: 'approved',
    });
    if (known !== ids.length) {
      throw new AppError('VALIDATION_ERROR', 400, [{ path: 'skillId', message: 'Unknown skill' }]);
    }
  }

  const offeredClean = offered.map((s) => ({
    skillId: s.skillId,
    level: s.level,
    ...(s.note ? { note: cleanText(s.note) } : {}),
  }));

  const [user, profile] = await Promise.all([
    User.findOne({ _id: userId, status: 'active' }).select('name').lean(),
    Profile.findOneAndUpdate(
      { userId },
      {
        $set: {
          offered: offeredClean,
          wanted,
          offeredSkillIds: offered.map((s) => s.skillId),
          wantedSkillIds: wanted.map((s) => s.skillId),
        },
      },
      { returnDocument: 'after', upsert: true },
    ).lean(),
  ]);

  if (!user) throw new AppError('NOT_FOUND', 404, [], 'User not found');
  matchFeedCache.clear();
  return toOwnProfileDto(user, profile);
}

export async function updateMyProfile(userId, updates) {
  const sanitized = {};
  if (updates.isPublic !== undefined) sanitized.isPublic = updates.isPublic;
  if (updates.headline !== undefined) sanitized.headline = cleanText(updates.headline);
  if (updates.bio !== undefined) sanitized.bio = cleanText(updates.bio);
  if (updates.avatarUrl !== undefined) sanitized.avatarUrl = updates.avatarUrl;
  if (updates.timezone !== undefined) sanitized.timezone = cleanText(updates.timezone);
  if (updates.languages !== undefined) sanitized.languages = updates.languages.map(cleanText);
  if (updates.availability !== undefined) sanitized.availability = updates.availability;
  if (updates.availabilityMeta !== undefined) sanitized.availabilityMeta = updates.availabilityMeta;

  const [user, profile] = await Promise.all([
    User.findOne({ _id: userId, status: 'active' }).select('name').lean(),
    Profile.findOneAndUpdate(
      { userId },
      { $set: sanitized },
      { returnDocument: 'after', upsert: true },
    ).lean(),
  ]);

  if (!user) throw new AppError('NOT_FOUND', 404, [], 'User not found');
  if (updates.isPublic !== undefined) matchFeedCache.clear();
  return toOwnProfileDto(user, profile);
}

export async function addLearningPreference(userId, body) {
  const pref = {
    skillName: cleanText(body.skillName),
    category: cleanText(body.category),
    currentLevel: body.currentLevel,
    goals: cleanText(body.goals),
    preferredFormat: body.preferredFormat,
    availableDays: body.availableDays.map(cleanText),
    preferredTime: cleanText(body.preferredTime),
    sessionDuration: cleanText(body.sessionDuration),
    notes: body.notes ? cleanText(body.notes) : '',
  };

  const profile = await Profile.findOneAndUpdate(
    { userId },
    { $setOnInsert: { userId } },
    { upsert: true, returnDocument: 'after' },
  );
  if (!profile) throw new AppError('NOT_FOUND', 404, [], 'Profile not found');
  const normalizedName = pref.skillName.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');
  const duplicate = profile.learningPreferences.some(
    (existing) =>
      existing.skillName.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ') === normalizedName,
  );
  if (duplicate) {
    throw new AppError('CONFLICT', 409, [], 'You already have a learning preference for this skill');
  }
  profile.learningPreferences.push(pref);
  await profile.save();
  matchFeedCache.clear();

  const preference = profile.learningPreferences[profile.learningPreferences.length - 1];
  const matches = await findMatchingSkillOfferings(pref.skillName, pref.category);
  return {
    preference: {
      id: String(preference._id),
      ...pref,
      createdAt: preference.createdAt,
      updatedAt: preference.updatedAt,
    },
    matches,
  };
}

function sanitizeLearningPreference(updates) {
  const sanitized = { ...updates };
  for (const key of ['skillName', 'goals', 'preferredTime', 'sessionDuration', 'notes']) {
    if (sanitized[key] !== undefined) sanitized[key] = cleanText(sanitized[key]);
  }
  if (sanitized.availableDays) sanitized.availableDays = sanitized.availableDays.map(cleanText);
  return sanitized;
}

export async function updateLearningPreference(userId, preferenceId, updates) {
  const profile = await Profile.findOne({ userId });
  const preference = profile?.learningPreferences.id(preferenceId);
  if (!preference) throw new AppError('NOT_FOUND', 404, [], 'Learning preference not found');

  const sanitized = sanitizeLearningPreference(updates);
  const nextName = sanitized.skillName ?? preference.skillName;
  const normalizedName = nextName.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');
  const duplicate = profile.learningPreferences.some(
    (existing) =>
      String(existing._id) !== String(preferenceId) &&
      existing.skillName.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ') === normalizedName,
  );
  if (duplicate) {
    throw new AppError('CONFLICT', 409, [], 'You already have a learning preference for this skill');
  }

  Object.assign(preference, sanitized);
  await profile.save();
  matchFeedCache.clear();
  return {
    id: String(preference._id),
    skillName: preference.skillName,
    category: preference.category,
    currentLevel: preference.currentLevel,
    goals: preference.goals,
    preferredFormat: preference.preferredFormat,
    availableDays: preference.availableDays,
    preferredTime: preference.preferredTime,
    sessionDuration: preference.sessionDuration,
    notes: preference.notes ?? '',
    createdAt: preference.createdAt,
    updatedAt: preference.updatedAt,
  };
}

export async function deleteLearningPreference(userId, preferenceId) {
  const profile = await Profile.findOne({ userId });
  const preference = profile?.learningPreferences.id(preferenceId);
  if (!preference) throw new AppError('NOT_FOUND', 404, [], 'Learning preference not found');
  preference.deleteOne();
  await profile.save();
  matchFeedCache.clear();
}

export async function getPublicProfile(targetUserId, requesterId) {
  const target = await User.findOne({ _id: targetUserId, status: 'active' })
    .select('name blockedUserIds')
    .lean();

  if (!target) {
    throw new AppError('NOT_FOUND', 404, [], 'Profile not found');
  }

  if (requesterId) {
    const requester = await User.findById(requesterId).select('blockedUserIds').lean();
    const targetBlockedMe = (target.blockedUserIds || []).some(
      (id) => String(id) === String(requesterId),
    );
    const iBlockedTarget = (requester?.blockedUserIds || []).some(
      (id) => String(id) === String(targetUserId),
    );
    if (targetBlockedMe || iBlockedTarget) {
      throw new AppError('NOT_FOUND', 404, [], 'Profile not found');
    }
  }

  const profile = await Profile.findOne({ userId: targetUserId })
    .populate('offered.skillId', 'name category')
    .populate('wanted.skillId', 'name category')
    .lean();
  if (profile?.isPublic === false) {
    throw new AppError('NOT_FOUND', 404, [], 'Profile not found');
  }
  return toPublicProfileDto(target, profile);
}

export async function blockUser(userId, targetId) {
  if (String(userId) === String(targetId)) {
    throw new AppError('INVALID_ACTION', 400, [], 'Cannot block yourself');
  }
  const targetExists = await User.exists({ _id: targetId, status: 'active' });
  if (!targetExists) {
    throw new AppError('NOT_FOUND', 404, [], 'User not found');
  }
  await User.updateOne({ _id: userId }, { $addToSet: { blockedUserIds: targetId } });
  matchFeedCache.clear();
}

export async function unblockUser(userId, targetId) {
  await User.updateOne({ _id: userId }, { $pull: { blockedUserIds: targetId } });
  matchFeedCache.clear();
}
