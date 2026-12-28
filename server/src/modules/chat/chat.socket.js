import { Server as SocketServer } from 'socket.io';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { User } from '../users/user.model.js';
import { getAccessCookieName, verifyAccessToken } from '../../utils/tokens.js';
import { socketJoinSchema, socketMessageSchema, socketTypingSchema } from './chat.schema.js';
import * as chatService from './chat.service.js';
import { Conversation } from './conversation.model.js';
import { Message } from './message.model.js';
import { toNotificationDto } from '../notifications/notification.service.js';

const MAX_BUFFER_BYTES = 10 * 1024; // 10 KB
const MSG_WINDOW_MS = 10 * 1000;
const MSG_MAX_PER_WINDOW = 20;
const TYPING_MIN_INTERVAL_MS = 250;

function parseCookieHeader(header = '') {
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

let activeIo = null;

export function getIo() {
  return activeIo;
}

export function emitToUser(io, userId, event, payload) {
  (io || activeIo)?.to(`user:${String(userId)}`).emit(event, payload);
}

function isUserOnline(io, userId) {
  return (io.sockets.adapter.rooms.get(`user:${String(userId)}`)?.size || 0) > 0;
}

function serializeMessage(message) {
  const doc = typeof message?.toObject === 'function' ? message.toObject() : message;
  if (!doc?._id) return null;
  return {
    id: String(doc._id),
    _id: String(doc._id),
    conversationId: String(doc.conversationId),
    senderId: String(doc.senderId),
    text: doc.text,
    clientMessageId: doc.clientMessageId || null,
    deliveredAt: doc.deliveredAt || null,
    createdAt: doc.createdAt,
  };
}

async function peerIdsFor(userId) {
  const conversations = await Conversation.find({ participants: userId }).select('participants').lean();
  const peers = new Set();
  for (const conversation of conversations) {
    for (const participant of conversation.participants || []) {
      const id = String(participant);
      if (id !== String(userId)) peers.add(id);
    }
  }
  return [...peers];
}

export async function publishChatMessage(io, result) {
  if (!io || !result?.message || result.duplicate) return result;
  const message = serializeMessage(result.message);
  if (!message) return result;

  io.to(`conv:${message.conversationId}`).emit('chat:message', { message });
  emitToUser(io, result.recipientId, 'message:received', { message });
  emitToUser(io, message.senderId, 'message:received', { message });

  if (result.notification) {
    const notification = toNotificationDto(result.notification);
    emitToUser(io, result.recipientId, 'notification:new', { notification });
  }

  if (result.recipientId && isUserOnline(io, result.recipientId) && !message.deliveredAt) {
    const deliveredAt = new Date();
    await Message.updateOne(
      { _id: message._id, deliveredAt: null },
      { $set: { deliveredAt } },
    );
    emitToUser(io, message.senderId, 'message:delivered', {
      messageId: message._id,
      conversationId: message.conversationId,
      deliveredAt,
    });
  }

  return { ...result, message: { ...message, deliveredAt: message.deliveredAt } };
}

export function attachSocketServer(httpServer) {
  const io = new SocketServer(httpServer, {
    maxHttpBufferSize: MAX_BUFFER_BYTES,
    cors: {
      origin: env.ALLOWED_ORIGINS,
      credentials: true,
    },
  });
  activeIo = io;
  const onlineUsers = new Map();

  io.use(async (socket, next) => {
    try {
      const origin = socket.handshake.headers.origin;
      if (!origin || !env.ALLOWED_ORIGINS.includes(origin)) {
        return next(new Error('ORIGIN_REJECTED'));
      }

      const cookies = parseCookieHeader(socket.handshake.headers.cookie);
      const token = cookies[getAccessCookieName()];
      if (!token) {
        return next(new Error('UNAUTHORIZED'));
      }

      const payload = verifyAccessToken(token);
      if (!payload?.sub) {
        return next(new Error('UNAUTHORIZED'));
      }

      const user = await User.findById(payload.sub).select('role status emailVerified').lean();
      if (!user || user.status !== 'active') {
        return next(new Error('ACCOUNT_INACTIVE'));
      }

      socket.user = {
        id: String(user._id),
        role: user.role,
        emailVerified: Boolean(user.emailVerified),
        exp: payload.exp,
      };
      return next();
    } catch {
      return next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;
    socket.join(`user:${userId}`);
    onlineUsers.set(userId, (onlineUsers.get(userId) || 0) + 1);
    socket.data.peerIds = [];

    peerIdsFor(userId)
      .then((peers) => {
        socket.data.peerIds = peers;
        if ((onlineUsers.get(userId) || 0) >= 1 && socket.connected) {
          if ((onlineUsers.get(userId) || 0) === 1) {
            for (const peerId of peers) {
              emitToUser(io, peerId, 'user:online', { userId });
              emitToUser(io, peerId, 'chat:presence', { userId, online: true });
            }
          }
          socket.emit('user:online', { userIds: peers.filter((id) => isUserOnline(io, id)) });
        }
      })
      .catch((err) => logger.error({ err: err?.message }, 'Presence lookup failed'));

    let expiryTimer = null;
    if (socket.user.exp) {
      const msUntilExp = socket.user.exp * 1000 - Date.now();
      if (msUntilExp <= 0) {
        socket.emit('auth:expired');
        socket.disconnect(true);
        return;
      }
      expiryTimer = setTimeout(() => {
        socket.emit('auth:expired');
        socket.disconnect(true);
      }, Math.min(msUntilExp, 2_147_483_647));
      expiryTimer.unref?.();
    }

    const msgTimestamps = [];
    const typingTimestamps = new Map();

    socket.on('chat:join', async (rawPayload, ack) => {
      try {
        const parsed = socketJoinSchema.safeParse(rawPayload);
        if (!parsed.success) {
          socket.emit('chat:error', { code: 'VALIDATION_ERROR', message: 'Invalid conversationId' });
          ack?.({ ok: false, code: 'VALIDATION_ERROR' });
          return;
        }

        const { conversationId } = parsed.data;
        const conversation = await Conversation.findOne({ _id: conversationId, participants: userId })
          .select('participants')
          .lean();
        if (!conversation) {
          socket.emit('chat:error', { code: 'NOT_FOUND', message: 'Conversation not found' });
          ack?.({ ok: false, code: 'NOT_FOUND' });
          return;
        }

        const room = `conv:${conversationId}`;
        await socket.join(room);
        const others = conversation.participants
          .map(String)
          .filter((participantId) => participantId !== userId);
        socket.emit('chat:presence', {
          conversationId,
          users: others.map((participantId) => ({
            userId: participantId,
            online: (onlineUsers.get(participantId) || 0) > 0,
          })),
        });
        if (onlineUsers.get(userId) === 1) {
          socket.to(room).emit('chat:presence', { conversationId, userId, online: true });
        }
        ack?.({ ok: true });
      } catch {
        socket.emit('chat:error', { code: 'INTERNAL_ERROR', message: 'Unable to join conversation' });
        ack?.({ ok: false, code: 'INTERNAL_ERROR' });
      }
    });

    const handleTyping = async (rawPayload, ack) => {
      try {
        const parsed = socketTypingSchema.safeParse(rawPayload);
        if (!parsed.success) {
          ack?.({ ok: false, code: 'VALIDATION_ERROR' });
          return;
        }

        const { conversationId, isTyping } = parsed.data;
        const room = `conv:${conversationId}`;
        const lastSentAt = typingTimestamps.get(conversationId) || 0;
        const allowed = await Conversation.exists({ _id: conversationId, participants: userId });
        if (!socket.rooms.has(room) || !allowed) {
          ack?.({ ok: false, code: 'NOT_FOUND' });
          return;
        }
        if (Date.now() - lastSentAt < TYPING_MIN_INTERVAL_MS) {
          ack?.({ ok: true });
          return;
        }

        typingTimestamps.set(conversationId, Date.now());
        const typingPayload = { conversationId, userId, isTyping };
        socket.to(room).emit('chat:typing', typingPayload);
        socket.to(room).emit(isTyping ? 'typing:start' : 'typing:stop', { conversationId, userId });
        ack?.({ ok: true });
      } catch (err) {
        logger.error({ err: err?.message }, 'Socket typing update failed');
        socket.emit('chat:error', { code: 'INTERNAL_ERROR', message: 'Unable to update typing status' });
        ack?.({ ok: false, code: 'INTERNAL_ERROR' });
      }
    };

    socket.on('chat:typing', handleTyping);
    socket.on('typing:start', (payload, ack) => {
      const parsed = socketJoinSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'VALIDATION_ERROR' });
        return;
      }
      void handleTyping({ conversationId: parsed.data.conversationId, isTyping: true }, ack);
    });
    socket.on('typing:stop', (payload, ack) => {
      const parsed = socketJoinSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'VALIDATION_ERROR' });
        return;
      }
      void handleTyping({ conversationId: parsed.data.conversationId, isTyping: false }, ack);
    });

    socket.on('message:read', async (rawPayload, ack) => {
      try {
        const parsed = socketJoinSchema.safeParse(rawPayload);
        if (!parsed.success) {
          ack?.({ ok: false, code: 'VALIDATION_ERROR' });
          return;
        }
        const { conversationId } = parsed.data;
        const result = await chatService.markConversationRead(conversationId, userId);
        const readPayload = { conversationId, userId, at: result.at };
        io.to(`conv:${conversationId}`).emit('chat:read', readPayload);
        io.to(`conv:${conversationId}`).emit('message:read', readPayload);
        for (const participantId of result.participantIds || []) {
          emitToUser(io, participantId, 'message:read', readPayload);
        }
        emitToUser(io, userId, 'notification:read', { conversationId });
        ack?.({ ok: true, at: result.at });
      } catch (err) {
        const code = err?.code || 'INTERNAL_ERROR';
        ack?.({ ok: false, code });
      }
    });

    const handleMessageSend = async (rawPayload, ack) => {
      try {
        if (!socket.user.emailVerified) {
          socket.emit('chat:error', {
            code: 'EMAIL_NOT_VERIFIED',
            message: 'Please verify your email before sending messages',
          });
          ack?.({ ok: false, code: 'EMAIL_NOT_VERIFIED' });
          return;
        }
        const now = Date.now();
        while (msgTimestamps.length > 0 && now - msgTimestamps[0] > MSG_WINDOW_MS) {
          msgTimestamps.shift();
        }
        if (msgTimestamps.length >= MSG_MAX_PER_WINDOW) {
          socket.emit('chat:error', { code: 'RATE_LIMITED', message: 'Sending messages too fast' });
          ack?.({ ok: false, code: 'RATE_LIMITED' });
          return;
        }
        msgTimestamps.push(now);

        const parsed = socketMessageSchema.safeParse(rawPayload);
        if (!parsed.success) {
          socket.emit('chat:error', { code: 'VALIDATION_ERROR', message: 'Invalid message payload' });
          ack?.({ ok: false, code: 'VALIDATION_ERROR' });
          return;
        }

        const result = await chatService.createMessage({
          conversationId: parsed.data.conversationId,
          senderId: userId, // Strictly from authenticated socket, never from payload
          text: parsed.data.text,
          clientMessageId: parsed.data.clientMessageId || parsed.data.clientId,
        });

        if (!result.duplicate) await publishChatMessage(io, result);
        ack?.({ ok: true, message: serializeMessage(result.message), duplicate: Boolean(result.duplicate) });
      } catch (err) {
        const code = err?.code || 'INTERNAL_ERROR';
        const message = err?.isOperational ? err.message : 'Unable to send message';
        socket.emit('chat:error', { code, message });
        ack?.({ ok: false, code });
      }
    };

    socket.on('chat:message', handleMessageSend);
    socket.on('message:send', handleMessageSend);

    socket.on('presence:sync', () => {
      const peers = socket.data.peerIds || [];
      socket.emit('user:online', { userIds: peers.filter((id) => isUserOnline(io, id)) });
    });

    socket.on('disconnecting', () => {
      if (onlineUsers.get(userId) !== 1) return;
      for (const peerId of socket.data.peerIds || []) {
        emitToUser(io, peerId, 'user:offline', { userId });
        emitToUser(io, peerId, 'chat:presence', { userId, online: false });
      }
      for (const room of socket.rooms) {
        if (room.startsWith('conv:')) {
          socket.to(room).emit('chat:presence', {
            conversationId: room.slice('conv:'.length),
            userId,
            online: false,
          });
        }
      }
    });

    socket.on('disconnect', () => {
      const count = onlineUsers.get(userId) || 0;
      if (count <= 1) onlineUsers.delete(userId);
      else onlineUsers.set(userId, count - 1);
      if (expiryTimer) clearTimeout(expiryTimer);
    });
  });

  return io;
}
