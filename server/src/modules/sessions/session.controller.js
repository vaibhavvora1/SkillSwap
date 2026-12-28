import { emitToUser } from '../chat/chat.socket.js';
import * as walletService from '../wallet/wallet.service.js';
import * as sessionService from './session.service.js';

async function notifySessionAndWallets(req, session) {
  const io = req.app?.get('io');
  if (!io || !session) return;
  const participants = [String(session.teacherId), String(session.learnerId)];
  for (const uid of participants) {
    emitToUser(io, uid, 'session:updated', { session });
    try {
      const wallet = await walletService.getMyWallet(uid);
      emitToUser(io, uid, 'wallet:updated', wallet);
    } catch {
      // ignore if wallet missing
    }
  }
}

export async function list(req, res) {
  const sessions = await sessionService.listMySessions(req.user.id);
  res.status(200).json({ success: true, data: { sessions } });
}

export async function getOne(req, res) {
  const session = await sessionService.getMySession(req.params.id, req.user.id);
  res.status(200).json({ success: true, data: { session } });
}

export async function create(req, res) {
  const idempotencyKey = req.get('idempotency-key') || undefined;
  const result = await sessionService.createSession({
    learnerId: req.user.id,
    ...req.body,
    idempotencyKey,
  });

  if (!result.duplicate) {
    await notifySessionAndWallets(req, result.session);
    const io = req.app?.get('io');
    if (io && result.notification) {
      emitToUser(io, result.session.teacherId, 'notification:new', {
        notification: result.notification,
      });
    }
  }

  res.status(result.duplicate ? 200 : 201).json({
    success: true,
    data: {
      session: result.session,
      ...(result.conversation ? { conversation: result.conversation } : {}),
      ...(result.conversationId ? { conversationId: result.conversationId } : {}),
    },
  });
}

export async function accept(req, res) {
  const session = await sessionService.acceptSession(
    req.params.id,
    req.user.id,
    req.body?.meetingUrl,
  );
  await notifySessionAndWallets(req, session);
  res.status(200).json({ success: true, data: { session } });
}

export async function decline(req, res) {
  const session = await sessionService.declineSession(req.params.id, req.user.id);
  await notifySessionAndWallets(req, session);
  res.status(200).json({ success: true, data: { session } });
}

export async function cancel(req, res) {
  const session = await sessionService.cancelSession(req.params.id, req.user.id, req.body?.reason);
  await notifySessionAndWallets(req, session);
  res.status(200).json({ success: true, data: { session } });
}

export async function confirm(req, res) {
  const session = await sessionService.confirmSession(req.params.id, req.user.id);
  await notifySessionAndWallets(req, session);
  res.status(200).json({ success: true, data: { session } });
}

export async function dispute(req, res) {
  const session = await sessionService.disputeSession(req.params.id, req.user.id, req.body.reason);
  await notifySessionAndWallets(req, session);
  res.status(200).json({ success: true, data: { session } });
}
