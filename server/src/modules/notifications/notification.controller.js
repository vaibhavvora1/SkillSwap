import * as notificationService from './notification.service.js';
import { emitToUser } from '../chat/chat.socket.js';

export async function list(req, res) {
  const { items, meta } = await notificationService.listMyNotifications(req.user.id, req.query);
  res.status(200).json({ success: true, data: { items, unread: meta.unread }, meta });
}

export async function readOne(req, res) {
  const notification = await notificationService.markOneRead(req.params.id, req.user.id);
  emitToUser(req.app?.get('io'), req.user.id, 'notification:read', {
    notificationId: String(notification._id),
  });
  res.status(200).json({ success: true, data: { notification } });
}

export async function readAll(req, res) {
  await notificationService.markAllRead(req.user.id);
  emitToUser(req.app?.get('io'), req.user.id, 'notification:read', { all: true });
  res.status(200).json({ success: true, data: { message: 'Notifications marked read' } });
}
