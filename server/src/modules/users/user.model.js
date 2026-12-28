import mongoose from 'mongoose';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    role: { type: String, enum: ['user', 'admin', 'owner'], default: 'user' },
    status: { type: String, enum: ['active', 'suspended', 'deleted'], default: 'active' },
    emailVerified: { type: Boolean, default: false },
    emailVerifiedAt: { type: Date },
    verifyEmailSentAt: { type: Date, select: false },
    verifyTokenHash: { type: String, select: false },
    verifyTokenExp: { type: Date, select: false },
    resetTokenHash: { type: String, select: false },
    resetTokenExp: { type: Date, select: false },
    failedLogins: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
    passwordChangedAt: { type: Date, select: false },
    lastLoginAt: { type: Date },
    blockedUserIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

userSchema.index({ verifyTokenHash: 1 }, { sparse: true });
userSchema.index({ resetTokenHash: 1 }, { sparse: true });
userSchema.index(
  { role: 1 },
  { unique: true, partialFilterExpression: { role: 'owner' } },
);

export const User = mongoose.model('User', userSchema);
