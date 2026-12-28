import * as chatService from './chat.service.js';
import { emitToUser, publishChatMessage } from './chat.socket.js';

export async function listConversations(req, res) {
  const conversations = await chatService.listMyConversations(req.user.id);
  res.status(200).json({ success: true, data: { conversations, items: conversations } });
}

export async function listMessages(req, res) {
  const { items, nextCursor } = await chatService.listMessages(req.params.id, req.user.id, {
    limit: req.query?.limit,
    cursor: req.query?.cursor,
  });
  res.status(200).json({ success: true, data: { messages: items, items, nextCursor } });
}

export async function sendMessage(req, res) {
  const result = await chatService.createMessage({
    conversationId: req.params.id,
    senderId: req.user.id,
    text: req.body.text,
    clientMessageId: req.body.clientMessageId,
  });

  const io = req.app?.get('io');
  const published = await publishChatMessage(io, result);

  res.status(result.duplicate ? 200 : 201).json({
    success: true,
    data: { message: published?.message || result.message, duplicate: Boolean(result.duplicate) },
  });
}

export async function markRead(req, res) {
  const result = await chatService.markConversationRead(req.params.id, req.user.id);
  const io = req.app?.get('io');
  const readPayload = {
    conversationId: req.params.id,
    userId: req.user.id,
    at: result.at,
  };
  io?.to(`conv:${req.params.id}`).emit('chat:read', readPayload);
  io?.to(`conv:${req.params.id}`).emit('message:read', readPayload);
  for (const participantId of result.participantIds || []) {
    emitToUser(io, participantId, 'message:read', readPayload);
  }
  emitToUser(io, req.user.id, 'notification:read', { conversationId: req.params.id });
  res.status(200).json({ success: true, data: result });
}
