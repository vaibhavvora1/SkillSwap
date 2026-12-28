import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireVerified } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './matching.controller.js';

const matchesQuerySchema = z.object({
  body: z.object({}).strict().optional(),
  query: z
    .object({
      limit: z.coerce.number().int().min(1).max(50).default(20),
      cursor: z.string().max(128).optional(),
    })
    .strict(),
  params: z.object({}).strict().optional(),
});

const router = Router();
router.get('/', requireAuth, requireVerified, validate(matchesQuerySchema), controller.listMatches);

export const matchingRoutes = router;
