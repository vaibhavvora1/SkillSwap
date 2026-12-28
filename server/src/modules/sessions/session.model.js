import mongoose from 'mongoose';

const { Schema } = mongoose;

const sessionSchema = new Schema(
  {
    teacherId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    learnerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    skillId: { type: Schema.Types.ObjectId, ref: 'Skill', required: true },
    title: { type: String, maxlength: 120 },
    message: { type: String, maxlength: 500 },
    startsAt: { type: Date, required: true },
    durationMin: { type: Number, enum: [30, 60, 90, 120], required: true },
    creditMin: { type: Number, required: true },
    purchasedCreditMin: { type: Number, default: 0, min: 0 },
    meetingUrl: { type: String },
    status: {
      type: String,
      enum: [
        'requested',
        'scheduled',
        'in_progress',
        'completed',
        'disputed',
        'settled',
        'declined',
        'expired',
        'cancelled',
      ],
      default: 'requested',
      index: true,
    },
    confirmations: {
      teacher: { type: Boolean, default: false },
      learner: { type: Boolean, default: false },
    },
    cancelledBy: { type: Schema.Types.ObjectId, ref: 'User' },
    cancelReason: { type: String, maxlength: 300 },
    idempotencyKey: { type: String, unique: true, sparse: true },
    version: { type: Number, default: 0 },
  },
  { timestamps: true },
);

sessionSchema.index({ teacherId: 1, startsAt: 1 });
sessionSchema.index({ learnerId: 1, startsAt: 1 });

export const Session = mongoose.model('Session', sessionSchema);
