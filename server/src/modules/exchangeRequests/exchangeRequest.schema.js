import { z } from 'zod';
import { objectIdSchema } from '../../middleware/validate.js';

const emptyPart = z.object({}).strict().optional();

export const createExchangeRequestSchema = z.object({
  body: z.object({
    contextSkillId: objectIdSchema,
    requestedSkillId: objectIdSchema,
    offeredSkillId: objectIdSchema,
    requestType: z.enum(['want_to_learn', 'will_teach']),
    message: z.string().trim().max(500).optional(),
  }).strict(),
  query: emptyPart,
  params: emptyPart,
});

export const requestIdSchema = z.object({
  body: emptyPart,
  query: emptyPart,
  params: z.object({ id: objectIdSchema }).strict(),
});

export const listRequestsSchema = z.object({
  body: emptyPart,
  query: z.object({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    status: z.enum(['pending', 'accepted', 'rejected', 'cancelled', 'completed']).optional(),
  }).strict(),
  params: emptyPart,
});
