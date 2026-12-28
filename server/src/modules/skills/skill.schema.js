import { z } from 'zod';
import { objectIdSchema } from '../../middleware/validate.js';

const skillBody = z
  .object({
    skillName: z.string().trim().min(2, 'Skill name is required').max(80),
    category: z.enum([
      'Development',
      'Design',
      'Marketing',
      'Business',
      'Photography',
      'Video Editing',
      'Education',
      'Other',
    ]),
    description: z.string().trim().min(10, 'Please describe what you can teach').max(1000),
    experienceLevel: z.enum(['Beginner', 'Intermediate', 'Advanced', 'Professional']),
    teachingExperience: z.enum([
      'No previous experience',
      'Less than 1 year',
      '1–3 years',
      '3+ years',
    ]),
    preferredFormat: z.enum(['Online', 'Offline', 'In Person', 'Both']),
    availableDays: z.array(z.string().trim().min(2).max(20)).min(1, 'Select at least one day').max(7),
    timeSlots: z.array(z.string().trim().min(2).max(40)).min(1, 'Select at least one time slot').max(10),
    sessionDuration: z.string().trim().min(2, 'Select a session duration').max(40),
    exchangeWant: z.string().trim().min(2, 'Describe what you would like in exchange').max(200),
    portfolioUrl: z.union([z.literal(''), z.string().trim().url('Enter a valid URL').max(300)]).optional(),
  })
  .strict();

export const createSkillSchema = z.object({
  body: skillBody,
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});

export const updateSkillSchema = z.object({
  body: skillBody.partial(),
  query: z.object({}).strict().optional(),
  params: z.object({ id: objectIdSchema }).strict(),
});

export const skillIdParamSchema = z.object({
  body: z.object({}).strict().optional(),
  query: z.object({}).strict().optional(),
  params: z.object({ id: objectIdSchema }).strict(),
});

export const searchSkillsSchema = z.object({
  body: z.object({}).strict().optional(),
  query: z
    .object({
      q: z.string().trim().max(80).default(''),
      limit: z.coerce.number().int().min(1).max(50).default(15),
    })
    .strict(),
  params: z.object({}).strict().optional(),
});

export const suggestSkillSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2, 'Skill name is too short').max(60, 'Skill name is too long'),
      category: z.string().trim().min(2).max(40).optional(),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});

export const skillTeachersQuerySchema = z.object({
  body: z.object({}).strict().optional(),
  query: z
    .object({
      limit: z.coerce.number().int().min(1).max(50).default(20),
      cursor: z.string().max(128).optional(),
    })
    .strict(),
  params: z.object({ id: objectIdSchema }).strict(),
});

export const publicOfferingsQuerySchema = z.object({
  body: z.object({}).strict().optional(),
  query: z
    .object({
      q: z.string().trim().max(80).default(''),
      category: z.enum([
        'Development',
        'Design',
        'Marketing',
        'Business',
        'Photography',
        'Video Editing',
        'Education',
        'Other',
      ]).optional(),
      experienceLevel: z.enum(['Beginner', 'Intermediate', 'Advanced', 'Professional']).optional(),
      format: z.enum(['Online', 'Offline', 'In Person', 'Both']).optional(),
      availability: z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']).optional(),
      sort: z.enum(['recent', 'updated', 'alphabetical']).default('recent'),
      page: z.coerce.number().int().min(1).max(10000).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(12),
      ownerId: objectIdSchema.optional(),
    })
    .strict(),
  params: z.object({}).strict().optional(),
});
