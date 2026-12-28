import mongoose from 'mongoose';

const { Schema } = mongoose;

const sessionCreditTransactionSchema = new Schema(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'Session', required: true, unique: true, index: true },
    learnerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tutorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    deductedCredits: { type: Number, required: true, min: 1 },
    creditedCredits: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['COMPLETED', 'FAILED'], required: true },
    learnerLedgerEntryId: { type: Schema.Types.ObjectId, ref: 'LedgerEntry', required: true },
    tutorLedgerEntryId: { type: Schema.Types.ObjectId, ref: 'LedgerEntry', required: true },
    completedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

export const SessionCreditTransaction = mongoose.model('SessionCreditTransaction', sessionCreditTransactionSchema);
