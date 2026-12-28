import mongoose from 'mongoose';

const { Schema } = mongoose;

const walletSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', unique: true, required: true },
    balance: { type: Number, default: 0, min: 0 },
    held: { type: Number, default: 0, min: 0 },
    // Purchased credits remain identifiable while sharing SkillSwap's existing wallet.
    purchasedBalance: { type: Number, default: 0, min: 0 },
    heldPurchased: { type: Number, default: 0, min: 0 },
    earnedToday: { type: Number, default: 0 },
    earnedDay: { type: String },
  },
  { timestamps: true },
);

export const Wallet = mongoose.model('Wallet', walletSchema);
