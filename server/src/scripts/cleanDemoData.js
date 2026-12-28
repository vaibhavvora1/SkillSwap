import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { withTransaction } from '../utils/withTransaction.js';
import { RefreshToken } from '../modules/auth/refreshToken.model.js';
import { Conversation } from '../modules/chat/conversation.model.js';
import { Message } from '../modules/chat/message.model.js';
import { Notification } from '../modules/notifications/notification.model.js';
import { Report } from '../modules/reports/report.model.js';
import { Review } from '../modules/reviews/review.model.js';
import { Session } from '../modules/sessions/session.model.js';
import { Profile } from '../modules/users/profile.model.js';
import { User } from '../modules/users/user.model.js';
import { LedgerEntry } from '../modules/wallet/ledger.model.js';
import { Wallet } from '../modules/wallet/wallet.model.js';

const args = new Set(process.argv.slice(2));
const confirm = args.has('--confirm');
const allowProd = args.has('--i-know-this-is-production');

if (env.NODE_ENV === 'production' && !allowProd) {
  logger.error('Refusing to run cleanDemoData in production without --i-know-this-is-production');
  process.exit(1);
}

const DEMO_EMAIL_REGEX = /(@example\.com$|^smoke|^e2e_|^test\d*@)/i;

await mongoose.connect(env.MONGODB_URI);

const demoUsers = await User.find({ email: DEMO_EMAIL_REGEX }).select('_id email').lean();
const demoUserIds = demoUsers.map((u) => u._id);

const userFilter = demoUserIds.length > 0 ? { _id: mongoose.trusted({ $in: demoUserIds }) } : { _id: null };
const byUserId = demoUserIds.length > 0 ? { userId: mongoose.trusted({ $in: demoUserIds }) } : { _id: null };
const sessionFilter =
  demoUserIds.length > 0
    ? {
        $or: [
          { teacherId: mongoose.trusted({ $in: demoUserIds }) },
          { learnerId: mongoose.trusted({ $in: demoUserIds }) },
        ],
      }
    : { _id: null };

const demoSessions = demoUserIds.length > 0 ? await Session.find(sessionFilter).select('_id').lean() : [];
const demoSessionIds = demoSessions.map((s) => s._id);

const convFilter =
  demoUserIds.length > 0
    ? {
        $or: [
          { participants: mongoose.trusted({ $in: demoUserIds }) },
          ...(demoSessionIds.length > 0
            ? [{ sessionId: mongoose.trusted({ $in: demoSessionIds }) }]
            : []),
        ],
      }
    : { _id: null };

const demoConvs = demoUserIds.length > 0 ? await Conversation.find(convFilter).select('_id').lean() : [];
const demoConvIds = demoConvs.map((c) => c._id);

const counts = {
  users: await User.countDocuments(userFilter),
  profiles: await Profile.countDocuments(byUserId),
  wallets: await Wallet.countDocuments(byUserId),
  ledgerEntries: await LedgerEntry.countDocuments(byUserId),
  refreshTokens: await RefreshToken.countDocuments(byUserId),
  notifications: await Notification.countDocuments(byUserId),
  sessions: await Session.countDocuments(sessionFilter),
  conversations: await Conversation.countDocuments(convFilter),
  messages:
    demoConvIds.length > 0
      ? await Message.countDocuments({ conversationId: mongoose.trusted({ $in: demoConvIds }) })
      : 0,
  reviews:
    demoUserIds.length > 0
      ? await Review.countDocuments({
          $or: [
            { reviewerId: mongoose.trusted({ $in: demoUserIds }) },
            { revieweeId: mongoose.trusted({ $in: demoUserIds }) },
          ],
        })
      : 0,
  reports:
    demoUserIds.length > 0
      ? await Report.countDocuments({
          $or: [
            { reporterId: mongoose.trusted({ $in: demoUserIds }) },
            { targetUserId: mongoose.trusted({ $in: demoUserIds }) },
          ],
        })
      : 0,
};

logger.info(
  { mode: confirm ? 'DELETE' : 'DRY_RUN', demoEmailPattern: DEMO_EMAIL_REGEX.source, counts },
  'cleanDemoData report (skills taxonomy is never touched)',
);

if (confirm && demoUserIds.length > 0) {
  await withTransaction(async (session) => {
    if (demoConvIds.length > 0) {
      await Message.deleteMany({ conversationId: mongoose.trusted({ $in: demoConvIds }) }, { session });
    }
    await Conversation.deleteMany(convFilter, { session });
    await Review.deleteMany(
      {
        $or: [
          { reviewerId: mongoose.trusted({ $in: demoUserIds }) },
          { revieweeId: mongoose.trusted({ $in: demoUserIds }) },
        ],
      },
      { session },
    );
    await Report.deleteMany(
      {
        $or: [
          { reporterId: mongoose.trusted({ $in: demoUserIds }) },
          { targetUserId: mongoose.trusted({ $in: demoUserIds }) },
        ],
      },
      { session },
    );
    await Session.deleteMany(sessionFilter, { session });
    await LedgerEntry.deleteMany(byUserId, { session });
    await Wallet.deleteMany(byUserId, { session });
    await Notification.deleteMany(byUserId, { session });
    await RefreshToken.deleteMany(byUserId, { session });
    await Profile.deleteMany(byUserId, { session });
    await User.deleteMany(userFilter, { session });
  });
  logger.info('Demo data deleted in one transaction.');
} else if (!confirm) {
  logger.info('Dry run complete. Re-run with --confirm to delete matched records.');
}

await mongoose.disconnect();
