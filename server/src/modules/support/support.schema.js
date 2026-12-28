import { z } from 'zod';

export const createSupportSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2, 'Enter your full name').max(80),
      email: z.string().trim().toLowerCase().email('Enter a valid email').max(254),
      category: z.enum([
        'Account Issues',
        'Skill Submission',
        'Finding a Learning Partner',
        'Scheduling Problems',
        'Technical Issues',
        'Report a User',
        'General Inquiry',
        'Other',
      ]),
      subject: z.string().trim().min(3, 'Enter a subject').max(150),
      message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});
