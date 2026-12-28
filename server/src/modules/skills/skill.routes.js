import { Router } from 'express';
import { requireAuth, requireVerified } from '../../middleware/auth.js';
import { suggestSkillLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './skill.controller.js';
import {
  createSkillSchema,
  searchSkillsSchema,
  skillIdParamSchema,
  skillTeachersQuerySchema,
  publicOfferingsQuerySchema,
  suggestSkillSchema,
  updateSkillSchema,
} from './skill.schema.js';

const router = Router();

router.get('/', requireAuth, validate(searchSkillsSchema), controller.searchSkills);
router.post(
  '/suggest',
  requireAuth,
  requireVerified,
  suggestSkillLimiter,
  validate(suggestSkillSchema),
  controller.suggestSkill,
);

router.get('/offerings', validate(publicOfferingsQuerySchema), controller.listPublic);
router.get('/mine', requireAuth, controller.listMine);
router.post('/', requireAuth, validate(createSkillSchema), controller.create);
router.get('/:id', requireAuth, validate(skillIdParamSchema), controller.getSkillDetail);
router.get('/:id/teachers', requireAuth, validate(skillTeachersQuerySchema), controller.listSkillTeachers);
router.patch('/:id', requireAuth, validate(updateSkillSchema), controller.update);
router.delete('/:id', requireAuth, validate(skillIdParamSchema), controller.remove);

export const skillRoutes = router;
