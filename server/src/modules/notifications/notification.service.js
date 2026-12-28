import { AppError } from '../../utils/AppError.js';
import { Notification } from './notification.model.js';

export async function listMyNotifications(userId, { page = 1, limit = 20 } = {}) {
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);
  const skip = (safePage - 1) * safeLimit;

  const [items, total, unread] = await Promise.all([
    Notification.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Notification.countDocuments({ userId }),
    Notification.countDocuments({ userId, readAt: null }),
  ]);

  return { items, meta: { page: safePage, limit: safeLimit, total, unread } };
}

export async function markOneRead(notificationId, userId) {
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { $set: { readAt: new Date() } },
    { returnDocument: 'after' },
  ).lean();

  if (!updated) {
    throw new AppError('NOT_FOUND', 404, [], 'Notification not found');
  }
  return updated;
}

export async function markAllRead(userId) {
  await Notification.updateMany({ userId, readAt: null }, { $set: { readAt: new Date() } });
}

export async function createNotification({ userId, type, data }) {
  return Notification.create({ userId, type, data });
}

export function toNotificationDto(notification) {
  if (!notification) return null;
  const doc = typeof notification.toObject === 'function' ? notification.toObject() : notification;
  if (!doc?._id) return null;
  return {
    id: String(doc._id),
    _id: String(doc._id),
    userId: doc.userId ? String(doc.userId) : undefined,
    type: doc.type,
    data: doc.data || {},
    readAt: doc.readAt || null,
    createdAt: doc.createdAt,
  };
}

export async function createNotificationOnce({ userId, type, data, dedupeKey, dbSession }) {
  if (dedupeKey) {
    const existingQuery = Notification.findOne({ dedupeKey });
    if (dbSession) existingQuery.session(dbSession);
    const existing = await existingQuery.lean();
    if (existing) return null;
  }

  const doc = { userId, type, data };
  if (dedupeKey) doc.dedupeKey = dedupeKey;

  try {
    const created = await Notification.create([doc], dbSession ? { session: dbSession } : undefined);
    return created[0].toObject();
  } catch (err) {
    if (err?.code === 11000 && dedupeKey) return null;
    throw err;
  }
}
