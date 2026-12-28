import mongoose from 'mongoose';

const { Schema } = mongoose;

const exchangeRequestSchema = new Schema(
  {
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    receiverId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    contextSkillId: { type: Schema.Types.ObjectId, ref: 'SkillOffering', required: true },
    requestedSkillId: { type: Schema.Types.ObjectId, ref: 'SkillOffering', required: true },
    offeredSkillId: { type: Schema.Types.ObjectId, ref: 'SkillOffering', required: true },
    requestType: { type: String, enum: ['want_to_learn', 'will_teach'], required: true },
    message: { type: String, maxlength: 500, default: '' },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'cancelled', 'completed'],
      default: 'pending',
      index: true,
    },
    completionConfirmedBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation' },
  },
  { timestamps: true },
);

exchangeRequestSchema.index(
  { senderId: 1, receiverId: 1, requestedSkillId: 1, offeredSkillId: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } },
);
exchangeRequestSchema.index({ receiverId: 1, status: 1, createdAt: -1 });
exchangeRequestSchema.index({ senderId: 1, status: 1, createdAt: -1 });

export const SkillExchangeRequest = mongoose.model('SkillExchangeRequest', exchangeRequestSchema);
