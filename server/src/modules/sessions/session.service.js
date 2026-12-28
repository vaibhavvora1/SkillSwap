import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { cleanText } from '../../utils/sanitize.js';
import { Conversation } from '../chat/conversation.model.js';
import { Message } from '../chat/message.model.js';
import { createNotificationOnce, toNotificationDto } from '../notifications/notification.service.js';
import { emitToUser, getIo } from '../chat/chat.socket.js';
import { User } from '../users/user.model.js';
import * as walletService from '../wallet/wallet.service.js';
import { Session } from './session.model.js';
import { SESSION_COMPLETION_CREDIT_COST } from './session.constants.js';
import { canTransition } from './session.stateMachine.js';

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

async function loadParticipantNames(teacherId, learnerId) {
  const users = await User.find({
    _id: mongoose.trusted({ $in: [teacherId, learnerId] }),
  })
    .select('name')
    .lean();
  const map = new Map(users.map((u) => [String(u._id), u.name || 'SkillSwap Member']));
  return {
    teacherName: map.get(String(teacherId)) || 'SkillSwap Member',
    learnerName: map.get(String(learnerId)) || 'SkillSwap Member',
  };
}

export async function emitPersistentNotification({ userId, type, data, dedupeKey }) {
  try {
    const doc = await createNotificationOnce({ userId, type, data, dedupeKey });
    if (doc) {
      const dto = toNotificationDto(doc);
      emitToUser(getIo(), userId, 'notification:new', { notification: dto });
      return dto;
    }
  } catch {
    // notification failure must not roll back committed work
  }
  return null;
}

export async function notifySessionSettled(sessionDoc) {
  const { teacherName, learnerName } = await loadParticipantNames(
    sessionDoc.teacherId,
    sessionDoc.learnerId,
  );
  const sid = String(sessionDoc._id);
  const baseData = {
    sessionId: sid,
    startsAt: sessionDoc.startsAt,
    durationMin: sessionDoc.durationMin,
    creditMin: SESSION_COMPLETION_CREDIT_COST,
  };
  await Promise.all([
    emitPersistentNotification({
      userId: sessionDoc.teacherId,
      type: 'SESSION_COMPLETED',
      dedupeKey: `session:completed:${sid}:${sessionDoc.teacherId}`,
      data: { ...baseData, otherUserName: learnerName },
    }),
    emitPersistentNotification({
      userId: sessionDoc.learnerId,
      type: 'SESSION_COMPLETED',
      dedupeKey: `session:completed:${sid}:${sessionDoc.learnerId}`,
      data: { ...baseData, otherUserName: teacherName },
    }),
    emitPersistentNotification({
      userId: sessionDoc.learnerId,
      type: 'WALLET_DEBITED',
      dedupeKey: `wallet:debit:release:${sid}:${sessionDoc.learnerId}`,
      data: { sessionId: sid, amountMin: SESSION_COMPLETION_CREDIT_COST, otherUserName: teacherName },
    }),
    emitPersistentNotification({
      userId: sessionDoc.teacherId,
      type: 'WALLET_CREDITED',
      dedupeKey: `wallet:credit:release:${sid}:${sessionDoc.teacherId}`,
      data: { sessionId: sid, amountMin: SESSION_COMPLETION_CREDIT_COST, otherUserName: learnerName },
    }),
  ]);
}

async function findParticipantSession(sessionId, userId) {
  const doc = await Session.findOne({
    _id: sessionId,
    $or: [{ teacherId: userId }, { learnerId: userId }],
  });
  if (!doc) {
    throw new AppError('NOT_FOUND', 404, [], 'Session not found');
  }
  return doc;
}

export async function listMySessions(userId) {
  return Session.find({ $or: [{ teacherId: userId }, { learnerId: userId }] })
    .sort({ startsAt: -1 })
    .lean();
}

export async function getMySession(sessionId, userId) {
  const doc = await findParticipantSession(sessionId, userId);
  return doc.toObject();
}

export async function createSession({
  learnerId,
  teacherId,
  skillId,
  startsAt,
  durationMin,
  title,
  message,
  idempotencyKey,
}) {
  if (String(learnerId) === String(teacherId)) {
    throw new AppError('INVALID_ACTION', 400, [], 'Cannot book a session with yourself');
  }

  if (idempotencyKey) {
    const existing = await Session.findOne({ idempotencyKey, learnerId }).lean();
    if (existing) {
      return { session: existing, duplicate: true };
    }
  }

  const [teacher, learner] = await Promise.all([
    User.findOne({ _id: teacherId, status: 'active' }).select('blockedUserIds').lean(),
    User.findById(learnerId).select('blockedUserIds').lean(),
  ]);

  if (!teacher) {
    throw new AppError('NOT_FOUND', 404, [], 'Teacher not found');
  }

  const blocked =
    (teacher.blockedUserIds || []).some((id) => String(id) === String(learnerId)) ||
    (learner?.blockedUserIds || []).some((id) => String(id) === String(teacherId));

  if (blocked) {
    throw new AppError('NOT_FOUND', 404, [], 'Teacher not found');
  }

  const startsAtMs = new Date(startsAt).getTime();
  const nowMs = Date.now();
  if (Number.isNaN(startsAtMs) || startsAtMs <= nowMs) {
    throw new AppError('VALIDATION_ERROR', 400, [{ path: 'body.startsAt', message: 'Start time must be in the future' }]);
  }
  if (startsAtMs - nowMs > 90 * 24 * 60 * 60 * 1000) {
    throw new AppError('VALIDATION_ERROR', 400, [{ path: 'body.startsAt', message: 'Start time must be within 90 days' }]);
  }

  const duplicateOpen = await Session.exists({
    learnerId,
    teacherId,
    skillId,
    status: mongoose.trusted({ $in: ['requested', 'scheduled'] }),
  });
  if (duplicateOpen) {
    throw new AppError(
      'CONFLICT',
      409,
      [],
      'You already have an open request for this skill with this teacher',
    );
  }

  const creditMin = SESSION_COMPLETION_CREDIT_COST;
  const cleanMsg = message ? cleanText(message) : '';
  const dbSession = await mongoose.startSession();
  let createdSession;
  let createdConversation;

  try {
    await dbSession.withTransaction(async () => {
      const sessionObjId = new mongoose.Types.ObjectId();
      const holdKey = idempotencyKey ? `hold:${idempotencyKey}` : `hold:${sessionObjId}`;

      const holdResult = await walletService.holdCredits({
        userId: learnerId,
        sessionId: sessionObjId,
        creditMin,
        idempotencyKey: holdKey,
        dbSession,
      });

      const [sessionDoc] = await Session.create(
        [
          {
            _id: sessionObjId,
            teacherId,
            learnerId,
            skillId,
            startsAt,
            durationMin,
            creditMin,
            purchasedCreditMin: holdResult.purchasedCreditMin || 0,
            title: title ? cleanText(title) : undefined,
            message: cleanMsg || undefined,
            idempotencyKey: idempotencyKey || undefined,
          },
        ],
        { session: dbSession },
      );

      const convObjId = new mongoose.Types.ObjectId();
      const now = new Date();
      const [convDoc] = await Conversation.create(
        [
          {
            _id: convObjId,
            participants: [learnerId, teacherId],
            sessionId: sessionDoc._id,
            ...(cleanMsg
              ? { lastMessage: { text: cleanMsg, at: now, senderId: learnerId } }
              : {}),
          },
        ],
        { session: dbSession },
      );

      if (cleanMsg) {
        await Message.create(
          [
            {
              conversationId: convObjId,
              senderId: learnerId,
              text: cleanMsg,
            },
          ],
          { session: dbSession },
        );
      }

      createdSession = sessionDoc;
      createdConversation = convDoc;
    });
  } finally {
    await dbSession.endSession();
  }

  const { teacherName, learnerName } = await loadParticipantNames(teacherId, learnerId);
  const sid = String(createdSession._id);
  const notification = await emitPersistentNotification({
    userId: teacherId,
    type: 'SESSION_REQUESTED',
    dedupeKey: `session:requested:${sid}:${teacherId}`,
    data: {
      sessionId: sid,
      conversationId: String(createdConversation._id),
      learnerId: String(learnerId),
      otherUserName: learnerName,
      startsAt: createdSession.startsAt,
      durationMin: createdSession.durationMin,
    },
  });
  await emitPersistentNotification({
    userId: learnerId,
    type: 'WALLET_HELD',
    dedupeKey: `wallet:held:${sid}:${learnerId}`,
    data: {
      sessionId: sid,
      amountMin: createdSession.creditMin,
      otherUserName: teacherName,
      startsAt: createdSession.startsAt,
      durationMin: createdSession.durationMin,
    },
  });

  return {
    session: createdSession.toObject(),
    conversation: createdConversation.toObject(),
    conversationId: String(createdConversation._id),
    notification,
    duplicate: false,
  };
}

export async function acceptSession(sessionId, userId, meetingUrl) {
  const doc = await findParticipantSession(sessionId, userId);
  if (String(doc.teacherId) !== String(userId)) {
    throw new AppError('FORBIDDEN', 403, [], 'Only the teacher can accept this session');
  }
  if (!canTransition(doc.status, 'scheduled')) {
    throw new AppError(
      'INVALID_TRANSITION',
      409,
      [],
      `Cannot accept session in status ${doc.status}`,
    );
  }

  const updateSet = { status: 'scheduled' };
  if (meetingUrl) updateSet.meetingUrl = meetingUrl;

  const updated = await Session.findOneAndUpdate(
    { _id: doc._id, status: doc.status, version: doc.version },
    { $set: updateSet, $inc: { version: 1 } },
    { returnDocument: 'after' },
  ).lean();

  if (!updated) throw new AppError('CONFLICT', 409, [], 'Concurrent session update');

  const { teacherName, learnerName } = await loadParticipantNames(updated.teacherId, updated.learnerId);
  const sid = String(updated._id);
  const baseData = {
    sessionId: sid,
    startsAt: updated.startsAt,
    durationMin: updated.durationMin,
  };
  await Promise.all([
    emitPersistentNotification({
      userId: updated.teacherId,
      type: 'SESSION_SCHEDULED',
      dedupeKey: `session:scheduled:${sid}:${updated.teacherId}`,
      data: { ...baseData, otherUserName: learnerName },
    }),
    emitPersistentNotification({
      userId: updated.learnerId,
      type: 'SESSION_SCHEDULED',
      dedupeKey: `session:scheduled:${sid}:${updated.learnerId}`,
      data: { ...baseData, otherUserName: teacherName },
    }),
  ]);

  return updated;
}

export async function declineSession(sessionId, userId) {
  const doc = await findParticipantSession(sessionId, userId);
  if (String(doc.teacherId) !== String(userId)) {
    throw new AppError('FORBIDDEN', 403, [], 'Only the teacher can decline this session');
  }
  if (!canTransition(doc.status, 'declined')) {
    throw new AppError(
      'INVALID_TRANSITION',
      409,
      [],
      `Cannot decline session in status ${doc.status}`,
    );
  }

  const dbSession = await mongoose.startSession();
  let updated;
  try {
    await dbSession.withTransaction(async () => {
      updated = await Session.findOneAndUpdate(
        { _id: doc._id, status: doc.status, version: doc.version },
        { $set: { status: 'declined' }, $inc: { version: 1 } },
        { returnDocument: 'after', session: dbSession },
      ).lean();

      if (!updated) throw new AppError('CONFLICT', 409, [], 'Concurrent session update');

      await walletService.refundCredits({
        sessionDoc: updated,
        refundMin: updated.creditMin,
        idempotencyKey: `refund:decline:${updated._id}`,
        dbSession,
      });
    });
  } finally {
    await dbSession.endSession();
  }

  const { teacherName } = await loadParticipantNames(updated.teacherId, updated.learnerId);
  const sid = String(updated._id);
  await Promise.all([
    emitPersistentNotification({
      userId: updated.learnerId,
      type: 'SESSION_DECLINED',
      dedupeKey: `session:declined:${sid}:${updated.learnerId}`,
      data: {
        sessionId: sid,
        startsAt: updated.startsAt,
        durationMin: updated.durationMin,
        otherUserName: teacherName,
      },
    }),
    emitPersistentNotification({
      userId: updated.learnerId,
      type: 'WALLET_REFUNDED',
      dedupeKey: `wallet:refund:decline:${sid}:${updated.learnerId}`,
      data: { sessionId: sid, amountMin: updated.creditMin, otherUserName: teacherName },
    }),
  ]);

  return updated;
}

export async function cancelSession(sessionId, userId, reason) {
  const doc = await findParticipantSession(sessionId, userId);
  if (!canTransition(doc.status, 'cancelled')) {
    throw new AppError(
      'INVALID_TRANSITION',
      409,
      [],
      `Cannot cancel session in status ${doc.status}`,
    );
  }

  const isLearner = String(doc.learnerId) === String(userId);
  const startsSoon = new Date(doc.startsAt).getTime() - Date.now() < TWO_HOURS_MS;
  const refundMin =
    isLearner && doc.status === 'scheduled' && startsSoon
      ? Math.floor(doc.creditMin / 2)
      : doc.creditMin;

  const dbSession = await mongoose.startSession();
  let updated;
  try {
    await dbSession.withTransaction(async () => {
      updated = await Session.findOneAndUpdate(
        { _id: doc._id, status: doc.status, version: doc.version },
        {
          $set: {
            status: 'cancelled',
            cancelledBy: userId,
            cancelReason: reason ? cleanText(reason) : undefined,
          },
          $inc: { version: 1 },
        },
        { returnDocument: 'after', session: dbSession },
      ).lean();

      if (!updated) throw new AppError('CONFLICT', 409, [], 'Concurrent session update');

      await walletService.refundCredits({
        sessionDoc: updated,
        refundMin,
        idempotencyKey: `refund:cancel:${updated._id}`,
        dbSession,
      });
    });
  } finally {
    await dbSession.endSession();
  }

  const { teacherName, learnerName } = await loadParticipantNames(updated.teacherId, updated.learnerId);
  const sid = String(updated._id);
  const teacherShare = Math.max(0, updated.creditMin - refundMin);
  const baseData = {
    sessionId: sid,
    startsAt: updated.startsAt,
    durationMin: updated.durationMin,
    cancelledBy: String(userId),
  };
  const notifTasks = [
    emitPersistentNotification({
      userId: updated.teacherId,
      type: 'SESSION_CANCELLED',
      dedupeKey: `session:cancelled:${sid}:${updated.teacherId}`,
      data: { ...baseData, otherUserName: learnerName },
    }),
    emitPersistentNotification({
      userId: updated.learnerId,
      type: 'SESSION_CANCELLED',
      dedupeKey: `session:cancelled:${sid}:${updated.learnerId}`,
      data: { ...baseData, otherUserName: teacherName },
    }),
  ];
  if (refundMin > 0) {
    notifTasks.push(
      emitPersistentNotification({
        userId: updated.learnerId,
        type: 'WALLET_REFUNDED',
        dedupeKey: `wallet:refund:cancel:${sid}:${updated.learnerId}`,
        data: { sessionId: sid, amountMin: refundMin, otherUserName: teacherName },
      }),
    );
  }
  if (teacherShare > 0) {
    notifTasks.push(
      emitPersistentNotification({
        userId: updated.teacherId,
        type: 'WALLET_CREDITED',
        dedupeKey: `wallet:credit:late:${sid}:${updated.teacherId}`,
        data: { sessionId: sid, amountMin: teacherShare, otherUserName: learnerName },
      }),
    );
  }
  await Promise.all(notifTasks);

  return updated;
}

export async function confirmSession(sessionId, userId) {
  const dbSession = await mongoose.startSession();
  let updated;
  let settledNow = false;
  try {
    await dbSession.withTransaction(async () => {
      settledNow = false;
      const doc = await Session.findOne({
        _id: sessionId,
        $or: [{ teacherId: userId }, { learnerId: userId }],
      }).session(dbSession);
      if (!doc) throw new AppError('NOT_FOUND', 404, [], 'Session not found');
      if (doc.status === 'settled') {
        updated = doc.toObject();
        return;
      }
      if (!['scheduled', 'in_progress', 'completed'].includes(doc.status)) {
        throw new AppError('INVALID_TRANSITION', 409, [], `Cannot confirm session in status ${doc.status}`);
      }

      const isTeacher = String(doc.teacherId) === String(userId);
      const confirmationKey = isTeacher ? 'teacher' : 'learner';
      if (doc.confirmations?.[confirmationKey]) {
        updated = doc.toObject();
        return;
      }

      doc.confirmations = {
        teacher: Boolean(doc.confirmations?.teacher || isTeacher),
        learner: Boolean(doc.confirmations?.learner || !isTeacher),
      };
      const bothConfirmed = doc.confirmations.teacher && doc.confirmations.learner;
      if (bothConfirmed) doc.status = 'settled';
      doc.version += 1;
      await doc.save({ session: dbSession });
      updated = doc.toObject();

      if (bothConfirmed) {
        await walletService.releaseCredits({
          sessionDoc: updated,
          idempotencyKey: `release:${updated._id}`,
          dbSession,
        });
        settledNow = true;
      }
    });
  } finally {
    await dbSession.endSession();
  }

  if (settledNow) {
    await notifySessionSettled(updated);
  }

  return updated;
}

export async function disputeSession(sessionId, userId, reason) {
  const doc = await findParticipantSession(sessionId, userId);
  if (!['scheduled', 'in_progress'].includes(doc.status)) {
    throw new AppError(
      'INVALID_TRANSITION',
      409,
      [],
      `Cannot dispute session in status ${doc.status}`,
    );
  }

  const updated = await Session.findOneAndUpdate(
    { _id: doc._id, status: doc.status, version: doc.version },
    { $set: { status: 'disputed', cancelReason: cleanText(reason) }, $inc: { version: 1 } },
    { returnDocument: 'after' },
  ).lean();

  if (!updated) throw new AppError('CONFLICT', 409, [], 'Concurrent session update');

  const { teacherName, learnerName } = await loadParticipantNames(updated.teacherId, updated.learnerId);
  const sid = String(updated._id);
  await Promise.all([
    emitPersistentNotification({
      userId: updated.teacherId,
      type: 'SESSION_DISPUTED',
      dedupeKey: `session:disputed:${sid}:${updated.teacherId}`,
      data: { sessionId: sid, startsAt: updated.startsAt, durationMin: updated.durationMin, otherUserName: learnerName },
    }),
    emitPersistentNotification({
      userId: updated.learnerId,
      type: 'SESSION_DISPUTED',
      dedupeKey: `session:disputed:${sid}:${updated.learnerId}`,
      data: { sessionId: sid, startsAt: updated.startsAt, durationMin: updated.durationMin, otherUserName: teacherName },
    }),
  ]);

  return updated;
}
