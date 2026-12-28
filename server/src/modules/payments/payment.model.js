import mongoose from 'mongoose';

const { Schema } = mongoose;

const paymentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    internalOrderId: { type: String, required: true, unique: true, immutable: true },
    razorpayOrderId: { type: String, unique: true, sparse: true },
    razorpayPaymentId: { type: String, unique: true, sparse: true },
    amount: { type: Number, required: true, min: 1 }, // INR paise
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    packageId: { type: String, required: true },
    packageName: { type: String, required: true },
    creditsPurchased: { type: Number, required: true, min: 1 }, // seconds
    status: {
      type: String,
      enum: ['CREATED', 'PENDING', 'PAID', 'FAILED', 'REFUNDED'],
      default: 'CREATED',
      required: true,
      index: true,
    },
    providerStatus: { type: String, maxlength: 40 },
    paymentMethod: { type: String, maxlength: 40 },
    signatureVerified: { type: Boolean, default: false },
    webhookVerified: { type: Boolean, default: false },
    idempotencyKey: { type: String, maxlength: 128 },
    paidAt: { type: Date },
    refundedAmount: { type: Number, default: 0, min: 0 }, // INR paise
    refundCreditRemoved: { type: Number, default: 0, min: 0 }, // wallet minutes
    refundCreditShortfall: { type: Number, default: 0, min: 0 }, // wallet minutes
  },
  { timestamps: true },
);

paymentSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);
paymentSchema.index({ userId: 1, createdAt: -1 });

export const Payment = mongoose.model('Payment', paymentSchema);
