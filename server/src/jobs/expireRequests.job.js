import mongoose from 'mongoose';
import { logger } from '../config/logger.js';
import { withTransaction } from '../utils/withTransaction.js';
import { Session } from '../modules/sessions/session.model.js';
import * as walletService from '../modules/wallet/wallet.service.js';

const EXPIRY_MS = 72 * 60 * 60 * 1000;

export async function runExpireRequests(now = new Date()) {
  const cutoff = new Date(now.getTime() - EXPIRY_MS);
  const candidates = await Session.find({
    status: 'requested',
    createdAt: mongoose.trusted({ $lt: cutoff }),
  })
    .limit(50)
    .lean();

  for (const doc of candidates) {
    try {
      await withTransaction(async (dbSession) => {
        const updated = await Session.findOneAndUpdate(
          { _id: doc._id, status: 'requested', version: doc.version },
          { $set: { status: 'expired' }, $inc: { version: 1 } },
          { returnDocument: 'after', session: dbSession },
        ).lean();
        if (!updated) return;

        await walletService.refundCredits({
          sessionDoc: updated,
          refundMin: updated.creditMin,
          idempotencyKey: `refund:expire:${updated._id}`,
          dbSession,
        });
      });
    } catch (err) {
      logger.error({ err: err.message, sessionId: String(doc._id) }, 'expireRequests job error');
    }
  }
}
