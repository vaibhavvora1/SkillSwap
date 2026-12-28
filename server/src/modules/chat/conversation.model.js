import mongoose from 'mongoose';

const { Schema } = mongoose;

const conversationSchema = new Schema(
  {
    participants: [{ type: Schema.Types.ObjectId, ref: 'User', index: true }],
    sessionId: { type: Schema.Types.ObjectId, ref: 'Session' },
    exchangeRequestId: { type: Schema.Types.ObjectId, ref: 'SkillExchangeRequest' },
    lastMessage: {
      text: { type: String },
      at: { type: Date },
      senderId: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    lastReadAt: { type: Map, of: Date },
  },
  { timestamps: true },
);

conversationSchema.index({ participants: 1, updatedAt: -1 });
conversationSchema.index({ exchangeRequestId: 1 }, { unique: true, sparse: true });

export const Conversation = mongoose.model('Conversation', conversationSchema);
