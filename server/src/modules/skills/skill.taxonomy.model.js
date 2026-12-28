import mongoose from 'mongoose';

const { Schema } = mongoose;

const skillSchema = new Schema({
  name: { type: String, required: true, unique: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  aliases: [{ type: String, trim: true }],
  category: { type: String, index: true },
  status: { type: String, enum: ['approved', 'pending'], default: 'approved', index: true },
  suggestedBy: { type: Schema.Types.ObjectId, ref: 'User' },
});

skillSchema.index({ name: 'text', aliases: 'text' });

export const Skill = mongoose.model('Skill', skillSchema);
