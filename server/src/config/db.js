import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';
import { User } from '../modules/users/user.model.js';
import { SkillExchangeRequest } from '../modules/exchangeRequests/exchangeRequest.model.js';
import { Wallet } from '../modules/wallet/wallet.model.js';
import { LedgerEntry } from '../modules/wallet/ledger.model.js';
import { Payment } from '../modules/payments/payment.model.js';
import { PaymentRefund } from '../modules/payments/paymentRefund.model.js';
import { WebhookEvent } from '../modules/payments/webhookEvent.model.js';
import { SessionCreditTransaction } from '../modules/sessions/sessionCreditTransaction.model.js';

mongoose.set('sanitizeFilter', true);

export async function connectDB(uri) {
  try {
    await mongoose.connect(uri, { autoIndex: env.NODE_ENV !== 'production' });
    await Promise.all([
      User.createIndexes(), SkillExchangeRequest.createIndexes(), Wallet.createIndexes(),
      LedgerEntry.createIndexes(), Payment.createIndexes(), PaymentRefund.createIndexes(), WebhookEvent.createIndexes(),
      SessionCreditTransaction.createIndexes(),
    ]);
    logger.info('Connected to MongoDB; required user, wallet, payment, and ledger indexes are ready');
  } catch (err) {
    logger.error(
      {
        errorName: err?.name,
        errorCode: err?.code,
        stack: err?.stack?.split('\n').slice(1).join('\n'),
      },
      'MongoDB connection or user-index initialization failed',
    );
    throw err;
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
