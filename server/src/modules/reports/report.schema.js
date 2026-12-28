import { z } from 'zod';
import { objectIdSchema } from '../../middleware/validate.js';

export const createReportSchema = z.object({
  body: z
    .object({
      targetUserId: objectIdSchema,
      sessionId: objectIdSchema.optional(),
      reason: z.enum(['harassment', 'no_show', 'spam', 'fake_account', 'unsafe', 'other']),
      details: z.string().trim().max(1000).optional(),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});
