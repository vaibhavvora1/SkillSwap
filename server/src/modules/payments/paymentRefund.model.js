import mongoose from 'mongoose';

const { Schema } = mongoose;

const paymentRefundSchema = new Schema(
  {
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    razorpayRefundId: { type: String, required: true, unique: true, immutable: true },
    razorpayPaymentId: { type: String, required: true, index: true },
    amount: { type: Number, required: true, min: 1 }, // INR paise
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    status: { type: String, enum: ['CREATED', 'PENDING', 'PROCESSED', 'FAILED'], default: 'CREATED', required: true },
    webhookEventId: { type: String, required: true, maxlength: 200 },
    creditRemoved: { type: Number, min: 0, default: 0 }, // wallet minutes
    creditShortfall: { type: Number, min: 0, default: 0 }, // wallet minutes already spent or held
  },
  { timestamps: true },
);

paymentRefundSchema.index({ paymentId: 1, createdAt: -1 });
paymentRefundSchema.index({ userId: 1, createdAt: -1 });

export const PaymentRefund = mongoose.model('PaymentRefund', paymentRefundSchema);
