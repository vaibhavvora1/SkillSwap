import mongoose from 'mongoose';

const { Schema } = mongoose;

const auditLogSchema = new Schema(
  {
    kind: { type: String, enum: ['admin', 'security'], required: true, index: true },
    action: { type: String, required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    targetType: { type: String },
    targetId: { type: Schema.Types.ObjectId },
    reason: { type: String },
    meta: { type: Schema.Types.Mixed },
    ip: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditLogSchema.index({ kind: 1, createdAt: -1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
