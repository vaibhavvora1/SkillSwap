import mongoose from 'mongoose';
import { SkillOffering } from '../skills/skill.model.js';
import { Skill } from '../skills/skill.taxonomy.model.js';
import { Profile } from '../users/profile.model.js';
import { User } from '../users/user.model.js';

export const matchFeedCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

const normalize = (value) => String(value || '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const exactNameRegexes = (names) => [...new Set(names.map(normalize).filter(Boolean))]
  .map((name) => new RegExp(`^${escapeRegex(name).replace(/\s+/g, '\\s+')}$`, 'i'));

function uniqueNames(values) {
  return [...new Map(values.filter(Boolean).map((value) => [normalize(value.name ?? value), value.name ?? value])).values()];
}

function appendNames(set, values) {
  for (const value of values) {
    const name = typeof value === 'string' ? value : value?.name;
    if (name) set.add(normalize(name));
  }
}

function publicSkillRows(skillRows, nameById) {
  return (skillRows || [])
    .map((row) => ({
      name: nameById.get(String(row.skillId)) ?? '',
      level: row.level,
    }))
    .filter((row) => row.name);
}

export async function getMatchesForUser(userId, { limit = 20, cursor } = {}) {
  const key = String(userId);
  let scored;
  const cached = matchFeedCache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    scored = cached.items;
  } else {
    const [meUser, myProfile, myOfferings] = await Promise.all([
      User.findById(userId).select('blockedUserIds').lean(),
      Profile.findOne({ userId }).lean(),
      SkillOffering.find({ userId, status: 'active' }).select('skillName').lean(),
    ]);

    if (!myProfile) return { items: [], nextCursor: null };

    const myOfferedIds = (myProfile.offeredSkillIds || []).map(String);
    const myWantedIds = (myProfile.wantedSkillIds || []).map(String);
    const preferenceNames = (myProfile.learningPreferences || []).map((row) => row.skillName);
    const customTeachingNames = myOfferings.map((row) => row.skillName);
    const namesToResolve = [...customTeachingNames, ...preferenceNames];
    const directSkillIds = [...new Set([...myOfferedIds, ...myWantedIds])]
      .filter(mongoose.isValidObjectId)
      .map((id) => new mongoose.Types.ObjectId(id));
    const taxonomyConditions = [];
    if (directSkillIds.length) {
      taxonomyConditions.push({ _id: mongoose.trusted({ $in: directSkillIds }) });
    }
    if (namesToResolve.length) {
      taxonomyConditions.push({ name: mongoose.trusted({ $in: exactNameRegexes(namesToResolve) }) });
    }
    const matchingTaxonomy = taxonomyConditions.length
      ? await Skill.find({ status: 'approved', $or: taxonomyConditions }).select('_id name').lean()
      : [];
    const taxonomyNameById = new Map(matchingTaxonomy.map((skill) => [String(skill._id), skill.name]));
    const taxonomyIdsByName = new Map(matchingTaxonomy.map((skill) => [normalize(skill.name), String(skill._id)]));
    const myTeachingNames = [
      ...customTeachingNames,
      ...myOfferedIds.map((id) => taxonomyNameById.get(id)).filter(Boolean),
    ];
    const myLearningNames = [
      ...preferenceNames,
      ...myWantedIds.map((id) => taxonomyNameById.get(id)).filter(Boolean),
    ];
    const myTeachingIds = new Set([
      ...myOfferedIds,
      ...myTeachingNames.map((name) => taxonomyIdsByName.get(normalize(name))).filter(Boolean),
    ]);
    const myLearningIds = new Set([
      ...myWantedIds,
      ...myLearningNames.map((name) => taxonomyIdsByName.get(normalize(name))).filter(Boolean),
    ]);
    const ownTaxonomyIds = [...myTeachingIds, ...myLearningIds]
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const profileConditions = [];
    if (myLearningIds.size) {
      profileConditions.push({
        offeredSkillIds: mongoose.trusted({ $in: [...myLearningIds].filter(mongoose.isValidObjectId) }),
      });
    }
    if (myTeachingIds.size) {
      profileConditions.push({
        wantedSkillIds: mongoose.trusted({ $in: [...myTeachingIds].filter(mongoose.isValidObjectId) }),
      });
      profileConditions.push({
        'learningPreferences.skillName': mongoose.trusted({ $in: exactNameRegexes(myTeachingNames) }),
      });
    }

    const listingMatches = myLearningNames.length
      ? await SkillOffering.find({
          $or: [
            { skillNameKey: mongoose.trusted({ $in: [...new Set(myLearningNames.map(normalize))] }) },
            { skillName: mongoose.trusted({ $in: exactNameRegexes(myLearningNames) }) },
          ],
          userId: mongoose.trusted({ $ne: new mongoose.Types.ObjectId(userId) }),
          status: 'active',
        })
          .select('userId')
          .lean()
      : [];
    const matchingProfiles = profileConditions.length
      ? await Profile.find({
          userId: mongoose.trusted({ $ne: new mongoose.Types.ObjectId(userId) }),
          isPublic: mongoose.trusted({ $ne: false }),
          $or: profileConditions,
        })
          .select('userId')
          .limit(200)
          .lean()
      : [];
    const candidateIds = [...new Set([
      ...matchingProfiles.map((profile) => String(profile.userId)),
      ...listingMatches.map((listing) => String(listing.userId)),
    ])];

    if (candidateIds.length === 0) {
      matchFeedCache.set(key, { at: Date.now(), items: [] });
      return { items: [], nextCursor: null };
    }

    const [profiles, candidateOfferings] = await Promise.all([
      Profile.find({
        userId: mongoose.trusted({ $in: candidateIds }),
        isPublic: mongoose.trusted({ $ne: false }),
      }).limit(200).lean(),
      SkillOffering.find({
        userId: mongoose.trusted({ $in: candidateIds }),
        status: 'active',
      })
        .select('userId skillName')
        .lean(),
    ]);
    const profileMap = new Map(profiles.map((profile) => [String(profile.userId), profile]));
    const validCandidateIds = [...profileMap.keys()];
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const users = await User.find({
      _id: mongoose.trusted({ $in: validCandidateIds }),
      status: 'active',
      emailVerified: true,
      lastActiveAt: mongoose.trusted({ $gte: thirtyDaysAgo }),
    })
      .select('name blockedUserIds')
      .lean();
    const userMap = new Map(users.map((user) => [String(user._id), user]));
    const offeringsByUser = new Map();
    for (const offering of candidateOfferings) {
      const ownerId = String(offering.userId);
      if (!offeringsByUser.has(ownerId)) offeringsByUser.set(ownerId, []);
      offeringsByUser.get(ownerId).push(offering.skillName);
    }

    const allTaxonomyIds = [
      ...ownTaxonomyIds,
      ...profiles.flatMap((profile) => [
        ...(profile.offeredSkillIds || []),
        ...(profile.wantedSkillIds || []),
        ...(profile.offered || []).map((row) => row.skillId),
        ...(profile.wanted || []).map((row) => row.skillId),
      ]),
    ].filter(mongoose.isValidObjectId);
    const taxonomyRows = allTaxonomyIds.length
      ? await Skill.find({ _id: mongoose.trusted({ $in: allTaxonomyIds }), status: 'approved' })
          .select('_id name')
          .lean()
      : [];
    const nameById = new Map(taxonomyRows.map((skill) => [String(skill._id), skill.name]));

    const myTeachSet = new Set();
    const myLearnSet = new Set();
    appendNames(myTeachSet, myTeachingNames);
    appendNames(myLearnSet, myLearningNames);
    for (const id of myTeachingIds) {
      const name = nameById.get(String(id));
      if (name) myTeachSet.add(normalize(name));
    }
    for (const id of myLearningIds) {
      const name = nameById.get(String(id));
      if (name) myLearnSet.add(normalize(name));
    }
    for (const row of myProfile.offered || []) {
      const name = nameById.get(String(row.skillId));
      if (name) myTeachSet.add(normalize(name));
    }
    for (const row of myProfile.wanted || []) {
      const name = nameById.get(String(row.skillId));
      if (name) myLearnSet.add(normalize(name));
    }

    const myTeach = [...myTeachSet];
    const myLearn = [...myLearnSet];
    scored = [];
    const blockedByMe = new Set((meUser?.blockedUserIds || []).map(String));
    for (const [candidateId, profile] of profileMap) {
      const candidate = userMap.get(candidateId);
      if (!candidate || blockedByMe.has(candidateId)) continue;
      if ((candidate.blockedUserIds || []).some((blockedId) => String(blockedId) === key)) continue;

      const candidateTeachingNames = (profile.offeredSkillIds || [])
        .map((id) => nameById.get(String(id)))
        .filter(Boolean);
      const candidateLearningNames = (profile.wantedSkillIds || [])
        .map((id) => nameById.get(String(id)))
        .filter(Boolean);
      for (const row of profile.offered || []) {
        const name = nameById.get(String(row.skillId));
        if (name) candidateTeachingNames.push(name);
      }
      for (const row of profile.wanted || []) {
        const name = nameById.get(String(row.skillId));
        if (name) candidateLearningNames.push(name);
      }
      candidateTeachingNames.push(...(offeringsByUser.get(candidateId) || []));
      candidateLearningNames.push(...(profile.learningPreferences || []).map((pref) => pref.skillName));
      const candidateTeachSet = new Set(candidateTeachingNames.map(normalize));
      const candidateLearnSet = new Set(candidateLearningNames.map(normalize));

      const canTeach = myLearn.filter((name) => candidateTeachSet.has(name));
      const wantsToLearn = myTeach.filter((name) => candidateLearnSet.has(name));
      if (canTeach.length === 0 && wantsToLearn.length === 0) continue;

      const skillFit = myLearn.length > 0 ? canTeach.length / myLearn.length : 0;
      const reciprocity = myTeach.length > 0 ? wantsToLearn.length / myTeach.length : 0;
      const ratingCount = profile.stats?.ratingCount || 0;
      const ratingAvg = profile.stats?.ratingAvg || 0;
      const bayesian = (5 * 4.2 + ratingAvg * ratingCount) / (5 + ratingCount);
      const reputation = bayesian / 5;
      const score = Math.round(
        (0.4 * skillFit + 0.25 * reciprocity + 0.15 * 0.5 + 0.15 * reputation + 0.05 * 0.5) * 100,
      );
      const reasons = [];
      const canTeachLabels = canTeach.map(
        (name) => candidateTeachingNames.find((candidateName) => normalize(candidateName) === name) ?? name,
      );
      const wantsToLearnLabels = wantsToLearn.map(
        (name) => myTeachingNames.find((teachingName) => normalize(teachingName) === name) ?? name,
      );
      if (canTeach.length) reasons.push(`Can teach: ${uniqueNames(canTeachLabels).join(', ')}`);
      if (wantsToLearn.length) reasons.push(`Wants to learn: ${uniqueNames(wantsToLearnLabels).join(', ')}`);

      scored.push({
        id: candidateId,
        name: candidate.name,
        headline: profile.headline ?? '',
        bio: profile.bio ?? '',
        avatarUrl: profile.avatarUrl ?? null,
        timezone: profile.timezone ?? 'Asia/Kolkata',
        languages: profile.languages ?? [],
        offered: publicSkillRows(profile.offered, nameById),
        wanted: publicSkillRows(profile.wanted, nameById),
        learningPreferences: (profile.learningPreferences || []).map((preference) => ({
          skillName: preference.skillName,
          category: preference.category,
        })),
        matchReasons: reasons,
        stats: profile.stats ?? { ratingAvg: 0, ratingCount: 0, sessionsTaught: 0, sessionsLearned: 0 },
        score,
      });
    }

    scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    matchFeedCache.set(key, { at: Date.now(), items: scored });
  }

  let offset = 0;
  if (cursor) {
    const decoded = Number(Buffer.from(String(cursor), 'base64url').toString('utf8'));
    if (Number.isInteger(decoded) && decoded >= 0) offset = decoded;
  }

  const items = scored.slice(offset, offset + limit);
  const nextOffset = offset + items.length;
  const nextCursor = nextOffset < scored.length ? Buffer.from(String(nextOffset)).toString('base64url') : null;
  return { items, nextCursor };
}
