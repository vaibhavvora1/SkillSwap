import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as reviewController from '../reviews/review.controller.js';
import * as controller from './user.controller.js';
import {
  deleteMeSchema,
  learningPreferenceIdParamSchema,
  learningPreferenceSchema,
  replaceSkillsSchema,
  updateMeSchema,
  updateLearningPreferenceSchema,
  updateProfileSchema,
  userIdParamSchema,
} from './user.schema.js';

const router = Router();

router.use(requireAuth);

router.get('/me', controller.getMe);
router.patch('/me', validate(updateMeSchema), controller.updateMe);
router.delete('/me', validate(deleteMeSchema), controller.deleteMe);
router.get('/me/profile', controller.getMyProfile);
router.patch('/me/profile', validate(updateProfileSchema), controller.updateMyProfile);
router.put('/me/profile/skills', validate(replaceSkillsSchema), controller.replaceProfileSkills);
router.post(
  '/me/learning-preferences',
  validate(learningPreferenceSchema),
  controller.addLearningPreference,
);
router.patch(
  '/me/learning-preferences/:preferenceId',
  validate(updateLearningPreferenceSchema),
  controller.updateLearningPreference,
);
router.delete(
  '/me/learning-preferences/:preferenceId',
  validate(learningPreferenceIdParamSchema),
  controller.deleteLearningPreference,
);
router.post('/:id/block', validate(userIdParamSchema), controller.blockUser);
router.delete('/:id/block', validate(userIdParamSchema), controller.unblockUser);

export const userRoutes = router;

const publicProfileRouter = Router();
publicProfileRouter.get('/:id', optionalAuth, validate(userIdParamSchema), controller.getPublicProfile);
publicProfileRouter.get('/:id/reviews', requireAuth, validate(userIdParamSchema), reviewController.listForProfile);

export const profileRoutes = publicProfileRouter;
