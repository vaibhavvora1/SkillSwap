import mongoose from 'mongoose';

const { Schema } = mongoose;

const supportTicketSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    category: {
      type: String,
      required: true,
      enum: [
        'Account Issues',
        'Skill Submission',
        'Finding a Learning Partner',
        'Scheduling Problems',
        'Technical Issues',
        'Report a User',
        'General Inquiry',
        'Other',
      ],
    },
    subject: { type: String, required: true, trim: true, maxlength: 150 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
  },
  { timestamps: true },
);

export const SupportTicket = mongoose.model('SupportTicket', supportTicketSchema);
