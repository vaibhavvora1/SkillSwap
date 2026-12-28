import { emitToUser } from '../chat/chat.socket.js';
import * as exchangeRequestService from './exchangeRequest.service.js';

function publishResult(req, result) {
  const io = req.app?.get('io');
  if (!io) return;
  for (const notification of result.notifications || []) {
    emitToUser(io, notification.userId, 'notification:new', { notification });
  }
  for (const userId of result.participantIds || []) {
    emitToUser(io, userId, 'exchange:request:updated', { request: result.request });
  }
  if (result.isNew) {
    emitToUser(io, result.request.receiver.id, 'exchange:request:new', { request: result.request });
  }
}

function sendResult(res, result, statusCode = 200) {
  const data = { request: result.request };
  if (result.conversationId) data.conversationId = result.conversationId;
  res.status(statusCode).json({ success: true, data });
}

export async function listReceived(req, res) {
  const result = await exchangeRequestService.listRequests('receiverId', req.user.id, req.validated.query);
  res.status(200).json({ success: true, data: result });
}

export async function listSent(req, res) {
  const result = await exchangeRequestService.listRequests('senderId', req.user.id, req.validated.query);
  res.status(200).json({ success: true, data: result });
}

export async function create(req, res) {
  const result = await exchangeRequestService.createRequest(req.user.id, req.validated.body);
  publishResult(req, result);
  sendResult(res, result, 201);
}

export async function accept(req, res) {
  const result = await exchangeRequestService.acceptRequest(req.params.id, req.user.id);
  publishResult(req, result);
  sendResult(res, result);
}

export async function reject(req, res) {
  const result = await exchangeRequestService.rejectRequest(req.params.id, req.user.id);
  publishResult(req, result);
  sendResult(res, result);
}

export async function cancel(req, res) {
  const result = await exchangeRequestService.cancelRequest(req.params.id, req.user.id);
  publishResult(req, result);
  sendResult(res, result);
}

export async function confirmComplete(req, res) {
  const result = await exchangeRequestService.confirmCompletion(req.params.id, req.user.id);
  publishResult(req, result);
  sendResult(res, result);
}
