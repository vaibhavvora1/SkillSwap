import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { cleanText } from '../../utils/sanitize.js';
import { checkBlockBetweenParticipants } from '../chat/chat.service.js';
import { Conversation } from '../chat/conversation.model.js';
import { Message } from '../chat/message.model.js';
import { Notification } from '../notifications/notification.model.js';
import { Profile } from '../users/profile.model.js';
import { User } from '../users/user.model.js';
import { SkillOffering } from '../skills/skill.model.js';
import { SkillExchangeRequest } from './exchangeRequest.model.js';
import {
  formatRequest,
  formatRequests,
  loadRequestForUser,
  populateRequest,
} from './exchangeRequest.dto.js';

async function runTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

async function getActiveOffering(id) {
  const offering = await SkillOffering.findOne({ _id: id, status: 'active' }).lean();
  if (!offering) throw new AppError('NOT_FOUND', 404, [], 'Skill offering not found');
  return offering;
}

async function validateSkillPair(senderId, input) {
  const [context, requested, offered] = await Promise.all([
    getActiveOffering(input.contextSkillId),
    getActiveOffering(input.requestedSkillId),
    getActiveOffering(input.offeredSkillId),
  ]);
  const receiverId = String(context.userId);
  if (receiverId === String(senderId)) {
    throw new AppError('INVALID_ACTION', 400, [], 'You cannot request an exchange with yourself');
  }
  if (String(requested.userId) !== receiverId || String(offered.userId) !== String(senderId)) {
    throw new AppError('INVALID_SKILL_OWNERSHIP', 400, [], 'Choose active skills owned by the correct participants');
  }
  if (input.requestType === 'want_to_learn' && String(requested._id) !== String(context._id)) {
    throw new AppError('INVALID_ACTION', 400, [], 'Want to Learn must request the displayed skill');
  }
  if (input.requestType === 'will_teach' && offered.skillNameKey !== context.skillNameKey) {
    throw new AppError('INVALID_ACTION', 400, [], 'I Will Teach requires your listing to match the displayed skill');
  }
  return { receiverId, requested, offered, context };
}

async function assertCanRequest(senderId, receiverId) {
  const [profile, receiver, blocked] = await Promise.all([
    Profile.findOne({ userId: receiverId }).select('isPublic').lean(),
    User.findOne({ _id: receiverId, status: 'active' }).select('_id').lean(),
    checkBlockBetweenParticipants([senderId, receiverId]),
  ]);
  if (!profile || !receiver || profile.isPublic === false || blocked) {
    throw new AppError('NOT_FOUND', 404, [], 'Skill offering not found');
  }
}

async function createNotificationInTransaction(session, userId, type, data) {
  const [notification] = await Notification.create([{ userId, type, data }], { session });
  return toNotificationDto(notification);
}

function toNotificationDto(notification) {
  return {
    id: String(notification._id),
    userId: String(notification.userId),
    type: notification.type,
    data: notification.data,
    createdAt: notification.createdAt,
  };
}

async function persistNewRequest(senderId, receiverId, input) {
  return runTransaction(async (session) => {
    const [request] = await SkillExchangeRequest.create(
      [{
        senderId,
        receiverId,
        contextSkillId: input.contextSkillId,
        requestedSkillId: input.requestedSkillId,
        offeredSkillId: input.offeredSkillId,
        requestType: input.requestType,
        message: cleanText(input.message || ''),
      }],
      { session },
    );
    const notification = await createNotificationInTransaction(
      session,
      receiverId,
      'SKILL_EXCHANGE_REQUESTED',
      { exchangeRequestId: String(request._id), requestType: request.requestType },
    );
    return { id: String(request._id), notification };
  });
}

export async function listRequests(ownerField, userId, { page, limit, status }) {
  const filter = { [ownerField]: userId };
  if (status) filter.status = status;
  const [docs, total] = await Promise.all([
    populateRequest(SkillExchangeRequest.find(filter))
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    SkillExchangeRequest.countDocuments(filter),
  ]);
  return {
    items: await formatRequests(docs),
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

export async function createRequest(senderId, input) {
  const { receiverId } = await validateSkillPair(senderId, input);
  await assertCanRequest(senderId, receiverId);
  let created;
  try {
    created = await persistNewRequest(senderId, receiverId, input);
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError('CONFLICT', 409, [], 'A matching pending exchange request already exists');
    }
    throw err;
  }
  const request = await formatRequest(await loadRequestForUser(created.id, senderId));
  return {
    request,
    notifications: [created.notification],
    participantIds: [senderId, receiverId],
    isNew: true,
  };
}

async function createAcceptedConversation(request, session) {
  const conversationId = new mongoose.Types.ObjectId();
  const messageText = cleanText(request.message || '');
  let initialMessage = null;
  if (messageText) {
    [initialMessage] = await Message.create(
      [{ conversationId, senderId: request.senderId, text: messageText }],
      { session },
    );
  }
  const [conversation] = await Conversation.create(
    [{
      _id: conversationId,
      participants: [request.senderId, request.receiverId],
      exchangeRequestId: request._id,
      ...(initialMessage
        ? { lastMessage: { text: messageText, at: initialMessage.createdAt, senderId: request.senderId } }
        : {}),
    }],
    { session },
  );
  return conversation;
}

async function decidePendingRequest(requestId, userId, decision) {
  return runTransaction(async (session) => {
    const request = await SkillExchangeRequest.findById(requestId).session(session);
    if (!request || ![String(request.senderId), String(request.receiverId)].includes(String(userId))) {
      throw new AppError('NOT_FOUND', 404, [], 'Exchange request not found');
    }
    const requiredActor = decision === 'cancelled' ? request.senderId : request.receiverId;
    if (String(requiredActor) !== String(userId)) {
      throw new AppError('FORBIDDEN', 403, [], 'You cannot perform this request action');
    }
    if (request.status !== 'pending') {
      throw new AppError('INVALID_TRANSITION', 409, [], `Cannot change a ${request.status} request`);
    }
    if (decision === 'accepted') {
      const conversation = await createAcceptedConversation(request, session);
      request.conversationId = conversation._id;
    }
    request.status = decision;
    await request.save({ session });
    const notifyUserId = decision === 'cancelled' ? request.receiverId : request.senderId;
    const type = `SKILL_EXCHANGE_${decision.toUpperCase()}`;
    const notification = await createNotificationInTransaction(session, notifyUserId, type, {
      exchangeRequestId: String(request._id),
      ...(request.conversationId ? { conversationId: String(request.conversationId) } : {}),
    });
    return { id: String(request._id), notification, conversationId: request.conversationId };
  });
}

async function applyDecision(requestId, userId, decision) {
  const result = await decidePendingRequest(requestId, userId, decision);
  const request = await formatRequest(await loadRequestForUser(result.id, userId));
  return {
    request,
    conversationId: result.conversationId ? String(result.conversationId) : null,
    notifications: [result.notification],
    participantIds: [request.sender.id, request.receiver.id],
  };
}

export const acceptRequest = (requestId, userId) => applyDecision(requestId, userId, 'accepted');
export const rejectRequest = (requestId, userId) => applyDecision(requestId, userId, 'rejected');
export const cancelRequest = (requestId, userId) => applyDecision(requestId, userId, 'cancelled');

async function confirmCompletionInTransaction(requestId, userId, session) {
  const request = await SkillExchangeRequest.findById(requestId).session(session);
  if (!request || ![String(request.senderId), String(request.receiverId)].includes(String(userId))) {
    throw new AppError('NOT_FOUND', 404, [], 'Exchange request not found');
  }
  if (!['accepted', 'completed'].includes(request.status)) {
    throw new AppError('INVALID_TRANSITION', 409, [], 'Only accepted exchanges can be completed');
  }
  if (request.status === 'completed') return { id: String(request._id), notifications: [] };
  const confirmed = new Set((request.completionConfirmedBy || []).map(String));
  if (confirmed.has(String(userId))) return { id: String(request._id), notifications: [] };
  confirmed.add(String(userId));
  request.completionConfirmedBy = [...confirmed];
  const bothConfirmed = [request.senderId, request.receiverId].every((id) => confirmed.has(String(id)));
  if (bothConfirmed) request.status = 'completed';
  await request.save({ session });
  const recipients = bothConfirmed
    ? [request.senderId, request.receiverId]
    : [[request.senderId, request.receiverId].find((id) => String(id) !== String(userId))];
  const type = bothConfirmed ? 'SKILL_EXCHANGE_COMPLETED' : 'SKILL_EXCHANGE_COMPLETION_CONFIRMATION';
  const notifications = await Promise.all(recipients.map((recipient) =>
    createNotificationInTransaction(session, recipient, type, { exchangeRequestId: String(request._id) }),
  ));
  return { id: String(request._id), notifications };
}

export async function confirmCompletion(requestId, userId) {
  const result = await runTransaction((session) => confirmCompletionInTransaction(requestId, userId, session));
  const request = await formatRequest(await loadRequestForUser(result.id, userId));
  return {
    request,
    notifications: result.notifications,
    participantIds: [request.sender.id, request.receiver.id],
  };
}
