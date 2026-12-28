import mongoose from 'mongoose';
import { logger } from '../config/logger.js';
import { emitToUser, getIo } from '../modules/chat/chat.socket.js';
import { createNotificationOnce, toNotificationDto } from '../modules/notifications/notification.service.js';
import { Session } from '../modules/sessions/session.model.js';
import { User } from '../modules/users/user.model.js';

export async function runSessionReminders(now = new Date()) {
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const upcoming = await Session.find({
    status: 'scheduled',
    startsAt: mongoose.trusted({ $gte: now, $lte: in24h }),
  })
    .limit(50)
    .lean();

  const userIds = [
    ...new Set(upcoming.flatMap((s) => [String(s.teacherId), String(s.learnerId)])),
  ];
  const users = userIds.length
    ? await User.find({ _id: mongoose.trusted({ $in: userIds }) }).select('name').lean()
    : [];
  const nameMap = new Map(users.map((u) => [String(u._id), u.name || 'SkillSwap Member']));

  let sent = 0;
  const io = getIo();
  for (const s of upcoming) {
    const sessionId = String(s._id);
    const teacherName = nameMap.get(String(s.teacherId)) || 'SkillSwap Member';
    const learnerName = nameMap.get(String(s.learnerId)) || 'SkillSwap Member';
    for (const [userId, otherUserName] of [
      [s.teacherId, learnerName],
      [s.learnerId, teacherName],
    ]) {
      const created = await createNotificationOnce({
        userId,
        type: 'SESSION_REMINDER',
        dedupeKey: `session:reminder:${sessionId}:${userId}`,
        data: {
          sessionId,
          startsAt: s.startsAt,
          durationMin: s.durationMin,
          otherUserName,
        },
      });
      if (!created) continue;
      if (io) {
        emitToUser(io, userId, 'notification:new', { notification: toNotificationDto(created) });
      }
      sent += 1;
    }
  }

  logger.debug({ upcoming: upcoming.length, sent }, 'Session reminder check completed');
  return { upcoming: upcoming.length, sent };
}
