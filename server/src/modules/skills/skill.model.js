import mongoose from 'mongoose';

const { Schema } = mongoose;

const skillOfferingSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    skillName: { type: String, required: true, trim: true, maxlength: 80 },
    skillNameKey: { type: String, required: true, trim: true, lowercase: true },
    category: {
      type: String,
      required: true,
      enum: [
        'Development',
        'Design',
        'Marketing',
        'Business',
        'Photography',
        'Video Editing',
        'Education',
        'Other',
      ],
      index: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    experienceLevel: {
      type: String,
      required: true,
      enum: ['Beginner', 'Intermediate', 'Advanced', 'Professional'],
    },
    teachingExperience: {
      type: String,
      required: true,
      enum: ['No previous experience', 'Less than 1 year', '1–3 years', '3+ years'],
    },
    preferredFormat: {
      type: String,
      required: true,
      enum: ['Online', 'Offline', 'In Person', 'Both'],
    },
    availableDays: [{ type: String }],
    timeSlots: [{ type: String }],
    sessionDuration: { type: String, required: true, maxlength: 40 },
    exchangeWant: { type: String, required: true, trim: true, maxlength: 200 },
    portfolioUrl: { type: String, trim: true, maxlength: 300 },
    status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
  },
  { timestamps: true },
);

skillOfferingSchema.index({ skillName: 'text', description: 'text', exchangeWant: 'text' });
skillOfferingSchema.index(
  { userId: 1, skillNameKey: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'active', skillNameKey: { $type: 'string' } },
  },
);

export const SkillOffering = mongoose.model('SkillOffering', skillOfferingSchema);
