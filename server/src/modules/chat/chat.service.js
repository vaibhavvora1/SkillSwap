import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { cleanText } from '../../utils/sanitize.js';
import { Session } from '../sessions/session.model.js';
import { Profile } from '../users/profile.model.js';
import { User } from '../users/user.model.js';
import { Notification } from '../notifications/notification.model.js';
import { SkillExchangeRequest } from '../exchangeRequests/exchangeRequest.model.js';
import { Conversation } from './conversation.model.js';
import { Message } from './message.model.js';

export async function listMyConversations(userId) {
  const me = String(userId);
  const convs = await Conversation.find({ participants: userId }).sort({ updatedAt: -1 }).lean();
  if (convs.length === 0) return [];

  const otherIds = convs
    .map((c) => (c.participants || []).find((p) => String(p) !== me))
    .filter(Boolean);
  const sessionIds = convs.map((c) => c.sessionId).filter(Boolean);
  const exchangeRequestIds = convs.map((c) => c.exchangeRequestId).filter(Boolean);

  const [users, profiles, sessions, exchangeRequests] = await Promise.all([
    otherIds.length
      ? User.find({ _id: mongoose.trusted({ $in: otherIds }) }).select('name').lean()
      : [],
    otherIds.length
      ? Profile.find({ userId: mongoose.trusted({ $in: otherIds }) }).select('userId avatarUrl headline').lean()
      : [],
    sessionIds.length
      ? Session.find({ _id: mongoose.trusted({ $in: sessionIds }) })
          .select('status startsAt durationMin creditMin teacherId learnerId skillId confirmations meetingUrl cancelReason')
          .lean()
      : [],
    exchangeRequestIds.length
      ? SkillExchangeRequest.find({ _id: mongoose.trusted({ $in: exchangeRequestIds }) })
          .select('status requestType requestedSkillId offeredSkillId')
          .populate('requestedSkillId', 'skillName category')
          .populate('offeredSkillId', 'skillName category')
          .lean()
      : [],
  ]);

  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const profileMap = new Map(profiles.map((p) => [String(p.userId), p]));
  const sessionMap = new Map(sessions.map((s) => [String(s._id), s]));
  const exchangeMap = new Map(exchangeRequests.map((request) => [String(request._id), request]));

  const items = await Promise.all(
    convs.map(async (c) => {
      const otherId = (c.participants || []).find((p) => String(p) !== me);
      const otherUserObj = otherId ? userMap.get(String(otherId)) : null;
      const otherProfObj = otherId ? profileMap.get(String(otherId)) : null;
      const sessionObj = c.sessionId ? sessionMap.get(String(c.sessionId)) : null;
      const exchangeObj = c.exchangeRequestId ? exchangeMap.get(String(c.exchangeRequestId)) : null;

      const lastReadMap = c.lastReadAt instanceof Map ? Object.fromEntries(c.lastReadAt) : c.lastReadAt || {};
      const lastRead = lastReadMap[me] ? new Date(lastReadMap[me]) : null;
      const lastReadAtByOther = otherId && lastReadMap[String(otherId)]
        ? new Date(lastReadMap[String(otherId)])
        : null;

      const unread = await Message.countDocuments({
        conversationId: c._id,
        senderId: mongoose.trusted({ $ne: new mongoose.Types.ObjectId(me) }),
        ...(lastRead ? { createdAt: mongoose.trusted({ $gt: lastRead }) } : {}),
      });

      return {
        id: String(c._id),
        _id: String(c._id),
        otherUser: otherId
          ? {
              id: String(otherId),
              name: otherUserObj?.name ?? 'SkillSwap Member',
              avatarUrl: otherProfObj?.avatarUrl ?? null,
              headline: otherProfObj?.headline ?? '',
            }
          : null,
        session: sessionObj
          ? {
              id: String(sessionObj._id),
              _id: String(sessionObj._id),
              status: sessionObj.status,
              startsAt: sessionObj.startsAt,
              durationMin: sessionObj.durationMin,
              creditMin: sessionObj.creditMin,
              teacherId: String(sessionObj.teacherId),
              learnerId: String(sessionObj.learnerId),
              skillId: String(sessionObj.skillId),
              confirmations: sessionObj.confirmations ?? { teacher: false, learner: false },
              meetingUrl: sessionObj.meetingUrl ?? null,
              cancelReason: sessionObj.cancelReason ?? null,
            }
          : null,
        exchange: exchangeObj
          ? {
              id: String(c.exchangeRequestId),
              status: exchangeObj.status,
              requestType: exchangeObj.requestType,
              requestedSkill: exchangeObj.requestedSkillId
                ? { id: String(exchangeObj.requestedSkillId._id), skillName: exchangeObj.requestedSkillId.skillName, category: exchangeObj.requestedSkillId.category }
                : null,
              offeredSkill: exchangeObj.offeredSkillId
                ? { id: String(exchangeObj.offeredSkillId._id), skillName: exchangeObj.offeredSkillId.skillName, category: exchangeObj.offeredSkillId.category }
                : null,
            }
          : null,
        lastMessage: c.lastMessage
          ? {
              text: c.lastMessage.text,
              at: c.lastMessage.at,
              senderId: c.lastMessage.senderId ? String(c.lastMessage.senderId) : null,
            }
          : null,
        unread,
        lastReadAtByOther,
        updatedAt: c.updatedAt,
      };
    }),
  );

  return items;
}

export async function getConversationForUser(conversationId, userId) {
  const conv = await Conversation.findOne({
    _id: conversationId,
    participants: userId,
  }).lean();

  if (!conv) {
    throw new AppError('NOT_FOUND', 404, [], 'Conversation not found');
  }
  return conv;
}

export async function listMessages(conversationId, userId, { limit = 50, cursor } = {}) {
  await getConversationForUser(conversationId, userId);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));

  const filter = { conversationId };
  if (cursor) {
    const dt = new Date(cursor);
    if (!Number.isNaN(dt.getTime())) {
      filter.createdAt = mongoose.trusted({ $lt: dt });
    }
  }

  const docs = await Message.find(filter)
    .sort({ createdAt: -1 })
    .limit(safeLimit + 1)
    .lean();

  const hasMore = docs.length > safeLimit;
  const sliced = hasMore ? docs.slice(0, safeLimit) : docs;
  const nextCursor =
    hasMore && sliced.length > 0 ? new Date(sliced[sliced.length - 1].createdAt).toISOString() : null;

  const items = sliced.map((doc) => ({
    id: String(doc._id),
    _id: String(doc._id),
    conversationId: String(doc.conversationId),
    senderId: String(doc.senderId),
    text: doc.text,
    clientMessageId: doc.clientMessageId || null,
    deliveredAt: doc.deliveredAt || null,
    createdAt: doc.createdAt,
  }));

  return { items, nextCursor };
}

export async function checkBlockBetweenParticipants(participants) {
  if (participants.length < 2) return false;
  const users = await User.find({ _id: mongoose.trusted({ $in: participants }) })
    .select('blockedUserIds status')
    .lean();

  if (users.some((u) => u.status !== 'active')) return true;

  const ids = users.map((u) => String(u._id));
  return users.some((u) =>
    (u.blockedUserIds || []).some((blockedId) => ids.includes(String(blockedId))),
  );
}

async function replayMessage(conversationId, existing) {
  const conv = await Conversation.findById(conversationId).select('participants').lean();
  const recipientId = conv?.participants?.find((id) => String(id) !== String(existing.senderId));
  const notification = await Notification.findOne({ dedupeKey: `chat:${existing._id}` }).lean();
  return {
    message: existing,
    notification,
    recipientId: recipientId ? String(recipientId) : null,
    duplicate: true,
  };
}

export async function createMessage({ conversationId, senderId, text, clientMessageId }) {
  const conv = await Conversation.findOne({
    _id: conversationId,
    participants: senderId,
  }).lean();

  if (!conv) {
    throw new AppError('NOT_FOUND', 404, [], 'Conversation not found');
  }

  const blocked = await checkBlockBetweenParticipants(conv.participants);
  if (blocked) {
    throw new AppError('FORBIDDEN', 403, [], 'Cannot message this user');
  }

  const clean = cleanText(text);
  if (!clean) {
    throw new AppError('VALIDATION_ERROR', 400, [], 'Message cannot be empty');
  }

  const safeClientId = typeof clientMessageId === 'string' ? clientMessageId.trim() : '';
  const recipientId = conv.participants.find((id) => String(id) !== String(senderId));
  if (!recipientId) throw new AppError('NOT_FOUND', 404, [], 'Conversation not found');

  if (safeClientId) {
    const existing = await Message.findOne({ conversationId, clientMessageId: safeClientId }).lean();
    if (existing) return replayMessage(conversationId, existing);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const payload = { conversationId, senderId, text: clean };
      if (safeClientId) payload.clientMessageId = safeClientId;
      const [message] = await Message.create([payload], { session });
      const update = await Conversation.updateOne(
        { _id: conversationId, participants: senderId },
        { $set: { lastMessage: { text: clean, at: message.createdAt, senderId } } },
        { session },
      );
      if (update.matchedCount !== 1) throw new AppError('NOT_FOUND', 404, [], 'Conversation not found');
      const [notification] = await Notification.create(
        [{
          userId: recipientId,
          type: 'CHAT_MESSAGE',
          dedupeKey: `chat:${message._id}`,
          data: {
            conversationId: String(conversationId),
            messageId: String(message._id),
            senderId: String(senderId),
          },
        }],
        { session },
      );
      result = {
        message: message.toObject(),
        notification: notification.toObject(),
        recipientId: String(recipientId),
        duplicate: false,
      };
    });
    return result;
  } catch (err) {
    if (safeClientId && (err?.code === 11000 || err?.cause?.code === 11000)) {
      const existing = await Message.findOne({ conversationId, clientMessageId: safeClientId }).lean();
      if (existing) return replayMessage(conversationId, existing);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export async function markConversationRead(conversationId, userId) {
  const now = new Date();
  const updated = await Conversation.findOneAndUpdate(
    { _id: conversationId, participants: userId },
    { $set: { [`lastReadAt.${userId}`]: now } },
    { returnDocument: 'after' },
  ).lean();

  if (!updated) {
    throw new AppError('NOT_FOUND', 404, [], 'Conversation not found');
  }
  await Notification.updateMany(
    { userId, type: 'CHAT_MESSAGE', 'data.conversationId': String(conversationId), readAt: null },
    { $set: { readAt: now } },
  );
  return {
    at: now,
    participantIds: (updated.participants || []).map((id) => String(id)),
  };
}
