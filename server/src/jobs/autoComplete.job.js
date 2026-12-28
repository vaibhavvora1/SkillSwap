import mongoose from 'mongoose';
import { logger } from '../config/logger.js';
import { withTransaction } from '../utils/withTransaction.js';
import { emitToUser, getIo } from '../modules/chat/chat.socket.js';
import { Session } from '../modules/sessions/session.model.js';

const AUTO_COMPLETE_DELAY_MS = 24 * 60 * 60 * 1000;

export async function runAutoComplete(now = new Date()) {
  const nowMs = now.getTime();
  const candidates = await Session.find({
    status: mongoose.trusted({ $in: ['scheduled', 'in_progress'] }),
    startsAt: mongoose.trusted({ $lt: new Date(nowMs - AUTO_COMPLETE_DELAY_MS) }),
  })
    .limit(50)
    .lean();

  const io = getIo();
  for (const doc of candidates) {
    const endTime = new Date(doc.startsAt).getTime() + doc.durationMin * 60 * 1000;
    if (nowMs - endTime < AUTO_COMPLETE_DELAY_MS) continue;

    try {
      let completedDoc = null;
      await withTransaction(async (dbSession) => {
        const updated = await Session.findOneAndUpdate(
          { _id: doc._id, status: doc.status, version: doc.version },
          { $set: { status: 'completed' }, $inc: { version: 1 } },
          { returnDocument: 'after', session: dbSession },
        ).lean();
        if (!updated) return;
        completedDoc = updated;
      });
      if (completedDoc) {
        if (io) {
          for (const uid of [String(completedDoc.teacherId), String(completedDoc.learnerId)]) {
            emitToUser(io, uid, 'session:updated', { session: completedDoc });
          }
        }
      }
    } catch (err) {
      logger.error({ err: err.message, sessionId: String(doc._id) }, 'autoComplete job error');
    }
  }
}
