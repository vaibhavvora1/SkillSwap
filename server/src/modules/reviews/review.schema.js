import { z } from 'zod';
import { objectIdSchema } from '../../middleware/validate.js';

export const createReviewSchema = z.object({
  body: z
    .object({
      rating: z.number().int().min(1).max(5),
      tags: z.array(z.string().trim().max(30)).max(5).default([]),
      comment: z.string().trim().max(500).optional(),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({ id: objectIdSchema }).strict(),
});

export const reviewSessionParamSchema = z.object({
  body: z.object({}).strict().optional(),
  query: z.object({}).strict().optional(),
  params: z.object({ id: objectIdSchema }).strict(),
});
