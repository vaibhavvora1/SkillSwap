import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { cleanText } from '../../utils/sanitize.js';
import { withTransaction } from '../../utils/withTransaction.js';
import { RefreshToken } from '../auth/refreshToken.model.js';
import { Report } from '../reports/report.model.js';
import { Session } from '../sessions/session.model.js';
import { clearSkillsCache } from '../skills/skill.service.js';
import { Skill } from '../skills/skill.taxonomy.model.js';
import { Profile } from '../users/profile.model.js';
import { User } from '../users/user.model.js';
import { LedgerEntry } from '../wallet/ledger.model.js';
import { Wallet } from '../wallet/wallet.model.js';
import * as walletService from '../wallet/wallet.service.js';
import { AuditLog } from './auditLog.model.js';

function decodeOffset(cursor) {
  if (!cursor) return 0;
  const n = Number(Buffer.from(String(cursor), 'base64url').toString('utf8'));
  return Number.isInteger(n) && n >= 0 ? n : 0;
}

function encodeOffset(offset) {
  return Buffer.from(String(offset)).toString('base64url');
}

function slugify(s) {
  return s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export async function getAdminStats() {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    newThisWeek,
    verifiedCount,
    activeLast7Days,
    walletAgg,
    sessionsThisWeek,
    openReports,
    openDisputes,
    recentUsers,
    recentLedger,
    statusAgg,
    pendingSkills,
  ] = await Promise.all([
    User.countDocuments({ status: mongoose.trusted({ $ne: 'deleted' }) }),
    User.countDocuments({ createdAt: mongoose.trusted({ $gte: weekAgo }) }),
    User.countDocuments({ emailVerified: true, status: mongoose.trusted({ $ne: 'deleted' }) }),
    User.countDocuments({ lastActiveAt: mongoose.trusted({ $gte: weekAgo }), status: 'active' }),
    Wallet.aggregate([{ $group: { _id: null, balance: { $sum: '$balance' }, held: { $sum: '$held' } } }]),
    Session.countDocuments({ createdAt: mongoose.trusted({ $gte: weekAgo }) }),
    Report.countDocuments({ status: 'open' }),
    Session.countDocuments({ status: 'disputed' }),
    User.find({ createdAt: mongoose.trusted({ $gte: thirtyDaysAgo }) }).select('createdAt').lean(),
    LedgerEntry.find({ createdAt: mongoose.trusted({ $gte: weekAgo }) })
      .select('direction amount createdAt')
      .lean(),
    Session.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Skill.countDocuments({ status: 'pending' }),
  ]);

  const verifiedPct = totalUsers > 0 ? Math.round((verifiedCount / totalUsers) * 1000) / 10 : 0;
  const creditsInCirculation = walletAgg[0]?.balance ?? 0;
  const creditsInEscrow = walletAgg[0]?.held ?? 0;

  const dayMap = new Map();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    dayMap.set(d, { signups: 0, earned: 0, spent: 0 });
  }
  for (const u of recentUsers) {
    const d = new Date(u.createdAt).toISOString().slice(0, 10);
    if (dayMap.has(d)) dayMap.get(d).signups += 1;
  }
  for (const l of recentLedger) {
    const d = new Date(l.createdAt).toISOString().slice(0, 10);
    if (!dayMap.has(d)) continue;
    if (l.direction === 'credit') dayMap.get(d).earned += l.amount;
    if (l.direction === 'debit') dayMap.get(d).spent += l.amount;
  }

  const signupsSeries = Array.from(dayMap.entries()).map(([label, v]) => ({
    label: label.slice(5),
    value: v.signups,
  }));
  const creditsSeries = Array.from(dayMap.entries()).map(([label, v]) => ({
    label: label.slice(5),
    earned: v.earned,
    spent: v.spent,
  }));
  const sessionsByStatus = statusAgg.map((row) => ({ status: String(row._id), count: row.count }));

  const attention = [];
  if (openDisputes > 0) {
    attention.push({
      id: 'disputes',
      kind: 'dispute',
      title: `${openDisputes} open session dispute${openDisputes === 1 ? '' : 's'}`,
      detail: 'Credits are held until an admin resolves the dispute.',
      to: '/admin/sessions',
    });
  }
  if (openReports > 0) {
    attention.push({
      id: 'reports',
      kind: 'report',
      title: `${openReports} open moderation report${openReports === 1 ? '' : 's'}`,
      detail: 'Review user reports and resolve or dismiss.',
      to: '/admin/reports',
    });
  }
  if (pendingSkills > 0) {
    attention.push({
      id: 'skills',
      kind: 'skill',
      title: `${pendingSkills} pending skill suggestion${pendingSkills === 1 ? '' : 's'}`,
      detail: 'Approve or reject user-submitted skills.',
      to: '/admin/skills',
    });
  }

  return {
    totalUsers,
    newThisWeek,
    verifiedPct,
    activeLast7Days,
    creditsInCirculation,
    creditsInEscrow,
    sessionsThisWeek,
    openReports,
    openDisputes,
    signupsSeries,
    creditsSeries,
    sessionsByStatus,
    attention,
  };
}

async function mapUserRows(users) {
  if (users.length === 0) return [];
  const ids = users.map((u) => u._id);

  const [profiles, wallets, skills] = await Promise.all([
    Profile.find({ userId: mongoose.trusted({ $in: ids }) }).lean(),
    Wallet.find({ userId: mongoose.trusted({ $in: ids }) }).lean(),
    Skill.find({}).select('name').lean(),
  ]);

  const profMap = new Map(profiles.map((p) => [String(p.userId), p]));
  const walMap = new Map(wallets.map((w) => [String(w.userId), w]));
  const skillNameMap = new Map(skills.map((s) => [String(s._id), s.name]));

  return users.map((u) => {
    const p = profMap.get(String(u._id));
    const w = walMap.get(String(u._id));
    const balance = w?.balance ?? 0;
    const held = w?.held ?? 0;

    return {
      id: String(u._id),
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
      emailVerified: Boolean(u.emailVerified),
      createdAt: new Date(u.createdAt).toISOString(),
      lastActiveAt: new Date(u.lastActiveAt || u.createdAt).toISOString(),
      wallet: {
        balance,
        held,
        available: Math.max(0, balance - held),
      },
      skills: {
        offered: (p?.offered || []).map((o) => ({
          id: String(o.skillId),
          name: skillNameMap.get(String(o.skillId)) || 'Skill',
          level: o.level,
          ...(o.note ? { note: o.note } : {}),
        })),
        wanted: (p?.wanted || []).map((wItem) => ({
          id: String(wItem.skillId),
          name: skillNameMap.get(String(wItem.skillId)) || 'Skill',
          level: wItem.level,
        })),
      },
      stats: {
        ratingAvg: p?.stats?.ratingAvg ?? 0,
        ratingCount: p?.stats?.ratingCount ?? 0,
        sessionsTaught: p?.stats?.sessionsTaught ?? 0,
        sessionsLearned: p?.stats?.sessionsLearned ?? 0,
      },
    };
  });
}

export async function listUsers({ q, status, verified, role, noOffered, minCredits, maxCredits, limit = 20, cursor } = {}) {
  const filter = {};
  if (status) filter.status = status;
  if (role) filter.role = role;
  if (verified === 'true') filter.emailVerified = true;
  if (verified === 'false') filter.emailVerified = false;
  if (q && q.trim()) {
    const safe = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(safe, 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const allMatching = await User.find(filter).sort({ createdAt: -1 }).limit(500).lean();
  let rows = await mapUserRows(allMatching);

  if (noOffered === 'true') {
    rows = rows.filter((r) => r.skills.offered.length === 0);
  }
  if (minCredits !== undefined) {
    rows = rows.filter((r) => r.wallet.available >= minCredits);
  }
  if (maxCredits !== undefined) {
    rows = rows.filter((r) => r.wallet.available <= maxCredits);
  }

  const offset = decodeOffset(cursor);
  const items = rows.slice(offset, offset + limit);
  const nextOffset = offset + items.length;
  return {
    items,
    nextCursor: nextOffset < rows.length ? encodeOffset(nextOffset) : null,
    total: rows.length,
  };
}

export async function getUserDetail(userId) {
  const user = await User.findById(userId).lean();
  if (!user) throw new AppError('NOT_FOUND', 404, [], 'User not found');

  const [row] = await mapUserRows([user]);
  const reportDocs = await Report.find({
    $or: [{ reporterId: userId }, { targetUserId: userId }],
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  const reports = await mapReports(reportDocs);
  return { user: row, reports };
}

export async function listLedger({ type, userId, from, to, limit = 25, cursor } = {}) {
  const filter = {};
  if (type) filter.type = type;
  if (userId) filter.userId = userId;
  if (from || to) {
    const range = {};
    if (from) range.$gte = new Date(from);
    if (to) range.$lte = new Date(to);
    filter.createdAt = mongoose.trusted(range);
  }

  const offset = decodeOffset(cursor);
  const docs = await LedgerEntry.find(filter)
    .sort({ createdAt: -1 })
    .skip(offset)
    .limit(limit + 1)
    .lean();

  const hasMore = docs.length > limit;
  const slice = hasMore ? docs.slice(0, limit) : docs;
  const userIds = [...new Set(slice.map((d) => String(d.userId)))];
  const users = userIds.length
    ? await User.find({ _id: mongoose.trusted({ $in: userIds }) }).select('name').lean()
    : [];
  const nameMap = new Map(users.map((u) => [String(u._id), u.name]));

  return {
    items: slice.map((d) => ({
      id: String(d._id),
      userId: String(d.userId),
      userName: nameMap.get(String(d.userId)) || 'Member',
      sessionId: d.sessionId ? String(d.sessionId) : null,
      type: d.type,
      amount: d.amount,
      direction: d.direction,
      reason: d.reason || '',
      createdAt: new Date(d.createdAt).toISOString(),
    })),
    nextCursor: hasMore ? encodeOffset(offset + slice.length) : null,
  };
}

export async function getUserSessions(userId) {
  const docs = await Session.find({
    $or: [{ teacherId: userId }, { learnerId: userId }],
  })
    .sort({ startsAt: -1 })
    .limit(50)
    .lean();
  return mapSessions(docs);
}

async function mapSessions(docs) {
  if (docs.length === 0) return [];
  const userIds = [...new Set(docs.flatMap((d) => [String(d.teacherId), String(d.learnerId)]))];
  const skillIds = [...new Set(docs.map((d) => String(d.skillId)))];
  const [users, skills] = await Promise.all([
    User.find({ _id: mongoose.trusted({ $in: userIds }) }).select('name').lean(),
    Skill.find({ _id: mongoose.trusted({ $in: skillIds }) }).select('name').lean(),
  ]);
  const userMap = new Map(users.map((u) => [String(u._id), u.name]));
  const skillMap = new Map(skills.map((s) => [String(s._id), s.name]));

  return docs.map((d) => ({
    id: String(d._id),
    teacherId: String(d.teacherId),
    teacherName: userMap.get(String(d.teacherId)) || 'Member',
    learnerId: String(d.learnerId),
    learnerName: userMap.get(String(d.learnerId)) || 'Member',
    skillName: skillMap.get(String(d.skillId)) || 'Skill',
    startsAt: new Date(d.startsAt).toISOString(),
    durationMin: d.durationMin,
    creditMin: d.creditMin,
    status: d.status,
    confirmations: d.confirmations || { teacher: false, learner: false },
    ...(d.cancelReason ? { disputeNote: d.cancelReason } : {}),
  }));
}

export async function listSessions({ status, limit = 50 } = {}) {
  const filter = status ? { status } : {};
  const docs = await Session.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
  return mapSessions(docs);
}

export async function listSkills({ status, q, category } = {}) {
  const filter = {};
  if (status) filter.status = status;
  if (category) filter.category = category;
  if (q && q.trim()) {
    const safe = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(safe, 'i');
    filter.$or = [{ name: regex }, { aliases: regex }];
  }

  const [skills, profiles] = await Promise.all([
    Skill.find(filter).sort({ category: 1, name: 1 }).lean(),
    Profile.find({}).select('offeredSkillIds wantedSkillIds').lean(),
  ]);

  const offerCounts = new Map();
  const wantCounts = new Map();
  for (const p of profiles) {
    for (const id of p.offeredSkillIds || []) {
      const k = String(id);
      offerCounts.set(k, (offerCounts.get(k) || 0) + 1);
    }
    for (const id of p.wantedSkillIds || []) {
      const k = String(id);
      wantCounts.set(k, (wantCounts.get(k) || 0) + 1);
    }
  }

  return skills.map((s) => ({
    id: String(s._id),
    name: s.name,
    category: s.category || 'Other',
    aliases: s.aliases || [],
    status: s.status,
    offeringCount: offerCounts.get(String(s._id)) || 0,
    wantingCount: wantCounts.get(String(s._id)) || 0,
  }));
}

export async function updateSkill(skillId, adminId, updates, ip) {
  const $set = {};
  if (updates.name !== undefined) {
    $set.name = cleanText(updates.name);
    $set.slug = slugify($set.name);
  }
  if (updates.category !== undefined) $set.category = cleanText(updates.category);
  if (updates.aliases !== undefined) $set.aliases = updates.aliases.map(cleanText);
  if (updates.status !== undefined) $set.status = updates.status;

  const updated = await Skill.findByIdAndUpdate(skillId, { $set }, { returnDocument: 'after' }).lean();
  if (!updated) throw new AppError('NOT_FOUND', 404, [], 'Skill not found');
  clearSkillsCache();

  await AuditLog.create({
    kind: 'admin',
    action: 'SKILL_UPDATED',
    actorId: adminId,
    targetType: 'Skill',
    targetId: updated._id,
    reason: `Updated skill (${updated.status})`,
    ip,
  });

  return { id: String(updated._id), status: updated.status };
}

export async function mergeSkills(fromId, intoId, adminId, ip) {
  if (String(fromId) === String(intoId)) {
    throw new AppError('VALIDATION_ERROR', 400, [], 'Cannot merge a skill into itself');
  }
  const [fromSkill, intoSkill] = await Promise.all([
    Skill.findById(fromId).lean(),
    Skill.findById(intoId).lean(),
  ]);
  if (!fromSkill || !intoSkill) {
    throw new AppError('NOT_FOUND', 404, [], 'Skill not found');
  }

  await withTransaction(async (session) => {
    await Profile.updateMany(
      { offeredSkillIds: fromId },
      { $addToSet: { offeredSkillIds: intoId } },
      { session },
    );
    await Profile.updateMany(
      { offeredSkillIds: fromId },
      { $pull: { offeredSkillIds: fromId } },
      { session },
    );
    await Profile.updateMany(
      { wantedSkillIds: fromId },
      { $addToSet: { wantedSkillIds: intoId } },
      { session },
    );
    await Profile.updateMany(
      { wantedSkillIds: fromId },
      { $pull: { wantedSkillIds: fromId } },
      { session },
    );
    await Skill.deleteOne({ _id: fromId }, { session });
  });
  clearSkillsCache();

  await AuditLog.create({
    kind: 'admin',
    action: 'SKILL_MERGED',
    actorId: adminId,
    targetType: 'Skill',
    targetId: intoSkill._id,
    reason: `Merged ${fromSkill.name} into ${intoSkill.name}`,
    ip,
  });

  return { mergedFrom: String(fromId), intoId: String(intoId) };
}

async function mapReports(docs) {
  if (docs.length === 0) return [];
  const userIds = [...new Set(docs.flatMap((r) => [String(r.reporterId), String(r.targetUserId)]))];
  const users = await User.find({ _id: mongoose.trusted({ $in: userIds }) }).select('name').lean();
  const nameMap = new Map(users.map((u) => [String(u._id), u.name]));

  return docs.map((r) => ({
    id: String(r._id),
    reporterId: String(r.reporterId),
    reporterName: nameMap.get(String(r.reporterId)) || 'Member',
    targetUserId: String(r.targetUserId),
    targetUserName: nameMap.get(String(r.targetUserId)) || 'Member',
    sessionId: r.sessionId ? String(r.sessionId) : null,
    reason: r.reason,
    details: r.details ?? '',
    status: r.status,
    resolvedBy: r.resolvedBy ? String(r.resolvedBy) : null,
    createdAt: new Date(r.createdAt).toISOString(),
  }));
}

export async function listReports({ status } = {}) {
  const filter = status ? { status } : {};
  const docs = await Report.find(filter).sort({ createdAt: -1 }).limit(50).lean();
  return mapReports(docs);
}

export async function resolveReport(reportId, adminId, { status, reason }, ip) {
  const report = await Report.findOneAndUpdate(
    { _id: reportId, status: 'open' },
    { $set: { status, resolvedBy: adminId } },
    { returnDocument: 'after' },
  ).lean();

  if (!report) throw new AppError('NOT_FOUND', 404, [], 'Open report not found');

  await AuditLog.create({
    kind: 'admin',
    action: 'REPORT_RESOLVED',
    actorId: adminId,
    targetType: 'Report',
    targetId: report._id,
    reason: cleanText(reason),
    ip,
  });

  return { id: String(report._id), status: report.status };
}

export async function suspendUser(targetUserId, adminId, { reason }, ip) {
  if (String(targetUserId) === String(adminId)) {
    throw new AppError('VALIDATION_ERROR', 400, [], 'Cannot suspend yourself');
  }

  const target = await User.findById(targetUserId).select('role status').lean();
  if (!target || target.status !== 'active') {
    throw new AppError('NOT_FOUND', 404, [], 'Active user not found');
  }
  if (target.role === 'owner') {
    throw new AppError('FORBIDDEN', 403, [], 'Permanent Owner account cannot be suspended');
  }

  const user = await User.findOneAndUpdate(
    { _id: targetUserId, status: 'active' },
    { $set: { status: 'suspended' } },
    { returnDocument: 'after' },
  ).lean();

  await RefreshToken.updateMany(
    { userId: targetUserId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: 'suspended' } },
  );

  await AuditLog.create({
    kind: 'admin',
    action: 'USER_SUSPENDED',
    actorId: adminId,
    targetType: 'User',
    targetId: user._id,
    reason: cleanText(reason),
    ip,
  });

  return { id: String(user._id), status: user.status };
}

export async function unsuspendUser(targetUserId, adminId, { reason }, ip) {
  const user = await User.findOneAndUpdate(
    { _id: targetUserId, status: 'suspended' },
    { $set: { status: 'active' } },
    { returnDocument: 'after' },
  ).lean();
  if (!user) throw new AppError('NOT_FOUND', 404, [], 'Suspended user not found');

  await AuditLog.create({
    kind: 'admin',
    action: 'USER_UNSUSPENDED',
    actorId: adminId,
    targetType: 'User',
    targetId: user._id,
    reason: cleanText(reason),
    ip,
  });

  return { id: String(user._id), status: user.status };
}

export async function logoutAllUser(targetUserId, adminId, { reason }, ip) {
  const exists = await User.exists({ _id: targetUserId });
  if (!exists) throw new AppError('NOT_FOUND', 404, [], 'User not found');

  await RefreshToken.updateMany(
    { userId: targetUserId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: 'logout_all' } },
  );

  await AuditLog.create({
    kind: 'admin',
    action: 'USER_LOGOUT_ALL',
    actorId: adminId,
    targetType: 'User',
    targetId: targetUserId,
    reason: cleanText(reason),
    ip,
  });

  return { id: String(targetUserId), revoked: true };
}

export async function resolveDispute(sessionId, adminId, { outcome, reason }, ip) {
  const updated = await withTransaction(async (dbSession) => {
    const doc = await Session.findOne({ _id: sessionId, status: 'disputed' }).session(dbSession);
    if (!doc) throw new AppError('NOT_FOUND', 404, [], 'Disputed session not found');

    const settled = await Session.findOneAndUpdate(
      { _id: doc._id, status: 'disputed', version: doc.version },
      { $set: { status: 'settled' }, $inc: { version: 1 } },
      { returnDocument: 'after', session: dbSession },
    ).lean();

    if (!settled) throw new AppError('CONFLICT', 409, [], 'Concurrent session update');

    if (outcome === 'pay_teacher') {
      await walletService.releaseCredits({
        sessionDoc: settled,
        idempotencyKey: `dispute:${settled._id}`,
        dbSession,
      });
    } else {
      const refundMin = outcome === 'refund' ? settled.creditMin : Math.floor(settled.creditMin / 2);
      await walletService.refundCredits({
        sessionDoc: settled,
        refundMin,
        idempotencyKey: `dispute:${settled._id}`,
        dbSession,
      });
    }

    await AuditLog.create(
      [
        {
          kind: 'admin',
          action: 'DISPUTE_RESOLVED',
          actorId: adminId,
          targetType: 'Session',
          targetId: settled._id,
          reason: cleanText(reason),
          meta: { outcome },
          ip,
        },
      ],
      { session: dbSession },
    );

    return settled;
  });

  return updated;
}

export async function adjustWallet(userId, adminId, { amountMin, direction, reason }, ip) {
  const result = await withTransaction(async (dbSession) => {
    const filter =
      direction === 'remove'
        ? {
            userId,
            $expr: mongoose.trusted({ $gte: [{ $subtract: ['$balance', '$held'] }, amountMin] }),
          }
        : { userId };

    const delta = direction === 'add' ? amountMin : -amountMin;
    const wallet = await Wallet.findOneAndUpdate(
      filter,
      { $inc: { balance: delta } },
      { returnDocument: 'after', session: dbSession },
    ).lean();

    if (!wallet) {
      throw new AppError(
        direction === 'remove' ? 'INSUFFICIENT_CREDITS' : 'NOT_FOUND',
        direction === 'remove' ? 402 : 404,
        [],
        direction === 'remove' ? 'Not enough available credits to remove' : 'Wallet not found',
      );
    }

    const cleanReason = cleanText(reason);
    await LedgerEntry.create(
      [
        {
          walletId: wallet._id,
          userId: new mongoose.Types.ObjectId(userId),
          type: 'ADJUSTMENT',
          amount: amountMin,
          direction: direction === 'add' ? 'credit' : 'debit',
          idempotencyKey: `adjust:${userId}:${crypto.randomUUID()}`,
          reason: cleanReason,
          createdBy: adminId,
        },
      ],
      { session: dbSession },
    );

    await AuditLog.create(
      [
        {
          kind: 'admin',
          action: 'WALLET_ADJUSTED',
          actorId: adminId,
          targetType: 'Wallet',
          targetId: wallet._id,
          reason: cleanReason,
          meta: { amountMin, direction },
          ip,
        },
      ],
      { session: dbSession },
    );

    return { balance: wallet.balance, held: wallet.held, available: wallet.balance - wallet.held };
  });

  return result;
}

export async function listAuditLogs({ kind, action, from, to, limit = 50 } = {}) {
  const filter = {};
  if (kind) filter.kind = kind;
  if (action && action.trim()) filter.action = action.trim();
  if (from || to) {
    const range = {};
    if (from) range.$gte = new Date(from);
    if (to) range.$lte = new Date(to);
    filter.createdAt = mongoose.trusted(range);
  }

  const docs = await AuditLog.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
  const actorIds = [...new Set(docs.map((d) => d.actorId).filter(Boolean).map(String))];
  const actors = actorIds.length
    ? await User.find({ _id: mongoose.trusted({ $in: actorIds }) }).select('name').lean()
    : [];
  const actorMap = new Map(actors.map((a) => [String(a._id), a.name]));

  return docs.map((d) => ({
    id: String(d._id),
    kind: d.kind,
    action: d.action,
    actorName: d.actorId ? actorMap.get(String(d.actorId)) || 'System' : 'System',
    ...(d.targetType ? { targetType: d.targetType } : {}),
    ...(d.targetId ? { targetId: String(d.targetId) } : {}),
    ...(d.reason ? { reason: d.reason } : {}),
    ...(d.ip ? { ip: d.ip } : {}),
    createdAt: new Date(d.createdAt).toISOString(),
  }));
}

export function getSettings() {
  return {
    signupBonusMinutes: env.SIGNUP_BONUS_MINUTES,
    dailyEarnCapMinutes: env.DAILY_EARN_CAP_MINUTES,
    sessionDurations: [30, 60, 90],
    autoCompleteHours: 24,
  };
}
