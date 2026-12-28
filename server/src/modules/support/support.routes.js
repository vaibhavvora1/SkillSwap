import { Router } from 'express';
import { optionalAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './support.controller.js';
import { createSupportSchema } from './support.schema.js';

const router = Router();

router.post('/', optionalAuth, validate(createSupportSchema), controller.create);

export const supportRoutes = router;
