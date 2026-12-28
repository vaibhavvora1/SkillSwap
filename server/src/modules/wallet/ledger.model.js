import mongoose from 'mongoose';
import crypto from 'node:crypto';

const { Schema } = mongoose;

const ledgerSchema = new Schema(
  {
    walletId: { type: Schema.Types.ObjectId, ref: 'Wallet', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    transactionId: { type: String, default: () => crypto.randomUUID(), unique: true, sparse: true, immutable: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'Session' },
    type: {
      type: String,
      enum: ['SIGNUP_BONUS', 'PURCHASE', 'PAYMENT_REFUND', 'HOLD', 'RELEASE_OUT', 'RELEASE_IN', 'REFUND', 'ADJUSTMENT'],
      required: true,
    },
    amount: { type: Number, required: true, min: 1 },
    purchasedAmount: { type: Number, min: 0, default: 0 },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', index: true },
    balanceBefore: { type: Number, min: 0 },
    balanceAfter: { type: Number, min: 0 },
    direction: { type: String, enum: ['credit', 'debit', 'hold', 'unhold'], required: true },
    idempotencyKey: { type: String, required: true, unique: true },
    reason: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const LedgerEntry = mongoose.model('LedgerEntry', ledgerSchema);
