import mongoose from 'mongoose';

const { Schema } = mongoose;

const webhookEventSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true, immutable: true },
    eventType: { type: String, required: true, maxlength: 80 },
    paymentId: { type: String, maxlength: 100 },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const WebhookEvent = mongoose.model('PaymentWebhookEvent', webhookEventSchema);
