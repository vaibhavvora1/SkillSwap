import mongoose from 'mongoose';

const { Schema } = mongoose;

const learningPreferenceSchema = new Schema(
  {
    skillName: { type: String, required: true, maxlength: 80 },
    category: { type: String, required: true, maxlength: 40 },
    currentLevel: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'] },
    goals: { type: String, maxlength: 500 },
    preferredFormat: { type: String, enum: ['Online', 'Offline', 'In Person', 'Both'] },
    availableDays: [{ type: String }],
    preferredTime: { type: String, maxlength: 40 },
    sessionDuration: { type: String, maxlength: 40 },
    notes: { type: String, maxlength: 500 },
  },
  { timestamps: true },
);

const profileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', unique: true, required: true },
    isPublic: { type: Boolean, default: true },
    headline: { type: String, maxlength: 120 },
    bio: { type: String, maxlength: 1000 },
    avatarUrl: { type: String },
    timezone: { type: String, default: 'Asia/Kolkata' },
    languages: [{ type: String }],
    offered: [
      {
        skillId: { type: Schema.Types.ObjectId, ref: 'Skill', required: true },
        level: { type: String, enum: ['beginner', 'intermediate', 'advanced', 'expert'] },
        note: { type: String, maxlength: 200 },
      },
    ],
    wanted: [
      {
        skillId: { type: Schema.Types.ObjectId, ref: 'Skill', required: true },
        level: { type: String, enum: ['beginner', 'intermediate', 'advanced'] },
      },
    ],
    offeredSkillIds: [{ type: Schema.Types.ObjectId, index: true }],
    wantedSkillIds: [{ type: Schema.Types.ObjectId, index: true }],
    availability: [
      {
        day: { type: Number, min: 0, max: 6 },
        startMin: { type: Number, min: 0, max: 1439 },
        endMin: { type: Number, min: 1, max: 1440 },
      },
    ],
    availabilityMeta: {
      preferredDurationMin: { type: Number, enum: [30, 60, 90, 120], default: 60 },
      formatPreference: { type: String, enum: ['Online', 'In Person', 'Both'], default: 'Online' },
    },
    learningPreferences: [learningPreferenceSchema],
    stats: {
      ratingAvg: { type: Number, default: 0 },
      ratingCount: { type: Number, default: 0 },
      sessionsTaught: { type: Number, default: 0 },
      sessionsLearned: { type: Number, default: 0 },
      medianResponseMin: { type: Number },
    },
  },
  { timestamps: true },
);

profileSchema.index({ 'learningPreferences.skillName': 1 });

export const Profile = mongoose.model('Profile', profileSchema);
