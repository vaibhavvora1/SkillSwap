import { z } from 'zod';
import { objectIdSchema } from '../../middleware/validate.js';

export const updateMeSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2, 'Name is too short').max(80, 'Name is too long'),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});

export const updateProfileSchema = z.object({
  body: z
    .object({
      isPublic: z.boolean().optional(),
      headline: z.string().trim().max(120).optional(),
      bio: z.string().trim().max(1000).optional(),
      avatarUrl: z.string().url().max(500).optional(),
      timezone: z.string().trim().max(64).optional(),
      languages: z.array(z.string().trim().max(40)).max(10).optional(),
      availability: z
        .array(
          z
            .object({
              day: z.number().int().min(0).max(6),
              startMin: z.number().int().min(0).max(1439),
              endMin: z.number().int().min(1).max(1440),
            })
            .strict()
            .refine((slot) => slot.startMin < slot.endMin, {
              message: 'End time must be after start time',
            }),
        )
        .max(21)
        .optional(),
      availabilityMeta: z
        .object({
          preferredDurationMin: z.union([z.literal(30), z.literal(60), z.literal(90), z.literal(120)]),
          formatPreference: z.enum(['Online', 'In Person', 'Both']),
        })
        .strict()
        .optional(),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});

const learningPreferenceFields = {
  skillName: z.string().trim().min(2, 'Enter the skill you want to learn').max(80),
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
  currentLevel: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  goals: z.string().trim().min(5, 'Share your learning goals').max(500),
  preferredFormat: z.enum(['Online', 'Offline', 'In Person', 'Both']),
  availableDays: z.array(z.string().trim().min(2).max(20)).min(1, 'Select at least one day').max(7),
  preferredTime: z.string().trim().min(2).max(40),
  sessionDuration: z.string().trim().min(2).max(40),
  notes: z.string().trim().max(500).optional(),
};

const learningPreferenceBody = z.object(learningPreferenceFields).strict();

export const learningPreferenceSchema = z.object({
  body: learningPreferenceBody,
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});

export const updateLearningPreferenceSchema = z.object({
  body: learningPreferenceBody.partial().refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  }),
  query: z.object({}).strict().optional(),
  params: z.object({ preferenceId: objectIdSchema }).strict(),
});

export const learningPreferenceIdParamSchema = z.object({
  body: z.object({}).strict().optional(),
  query: z.object({}).strict().optional(),
  params: z.object({ preferenceId: objectIdSchema }).strict(),
});

export const deleteMeSchema = z.object({
  body: z
    .object({
      password: z.string().min(1, 'Password is required').max(72),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});

export const userIdParamSchema = z.object({
  body: z.object({}).strict().optional(),
  query: z.object({}).strict().optional(),
  params: z.object({ id: objectIdSchema }).strict(),
});

const MAX_SKILLS = 10;
const uniqueSkillIds = (rows) => new Set(rows.map((r) => r.skillId)).size === rows.length;

const offeredSkillRow = z
  .object({
    skillId: objectIdSchema,
    level: z.enum(['beginner', 'intermediate', 'advanced', 'expert']),
    note: z.string().trim().max(200).optional(),
  })
  .strict();

const wantedSkillRow = z
  .object({
    skillId: objectIdSchema,
    level: z.enum(['beginner', 'intermediate', 'advanced']),
  })
  .strict();

export const replaceSkillsSchema = z.object({
  body: z
    .object({
      offered: z.array(offeredSkillRow).max(MAX_SKILLS).refine(uniqueSkillIds, 'Duplicate skill'),
      wanted: z.array(wantedSkillRow).max(MAX_SKILLS).refine(uniqueSkillIds, 'Duplicate skill'),
    })
    .strict()
    .refine((v) => !v.offered.some((o) => v.wanted.some((w) => w.skillId === o.skillId)), {
      message: 'A skill cannot be both taught and wanted',
      path: ['wanted'],
    }),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});
