import { z } from 'zod';
import { objectIdSchema } from '../../middleware/validate.js';

export const createSessionSchema = z.object({
  body: z
    .object({
      teacherId: objectIdSchema,
      skillId: objectIdSchema,
      startsAt: z.coerce.date(),
      durationMin: z.union([z.literal(30), z.literal(60), z.literal(90), z.literal(120)]),
      title: z.string().trim().max(120).optional(),
      message: z.string().trim().max(500).optional(),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});

export const sessionIdParamSchema = z.object({
  body: z.object({}).strict().optional(),
  query: z.object({}).strict().optional(),
  params: z.object({ id: objectIdSchema }).strict(),
});

export const acceptSessionSchema = z.object({
  body: z
    .object({
      meetingUrl: z.string().url().max(500).optional(),
    })
    .strict()
    .optional(),
  query: z.object({}).strict().optional(),
  params: z.object({ id: objectIdSchema }).strict(),
});

export const cancelSessionSchema = z.object({
  body: z
    .object({
      reason: z.string().trim().max(300).optional(),
    })
    .strict()
    .optional(),
  query: z.object({}).strict().optional(),
  params: z.object({ id: objectIdSchema }).strict(),
});

export const disputeSessionSchema = z.object({
  body: z
    .object({
      reason: z.string().trim().min(5, 'Reason is required').max(500),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({ id: objectIdSchema }).strict(),
});
