import mongoose from 'mongoose';

const { Schema } = mongoose;

const reviewSchema = new Schema(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'Session', required: true },
    reviewerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    revieweeId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    tags: [{ type: String }],
    comment: { type: String, maxlength: 500 },
    visible: { type: Boolean, default: false },
  },
  { timestamps: true },
);

reviewSchema.index({ sessionId: 1, reviewerId: 1 }, { unique: true });

export const Review = mongoose.model('Review', reviewSchema);
