import { Router } from 'express';
import { Session } from '../sessions/session.model.js';
import { Skill } from '../skills/skill.taxonomy.model.js';
import { User } from '../users/user.model.js';

const CACHE_TTL_MS = 5 * 60 * 1000;
let statsCache = { at: 0, data: null };

const router = Router();

router.get('/stats', async (_req, res) => {
  if (statsCache.data && Date.now() - statsCache.at < CACHE_TTL_MS) {
    return res.status(200).json({ success: true, data: statsCache.data });
  }

  const [users, skills, sessionsCompleted] = await Promise.all([
    User.countDocuments({ status: 'active' }),
    Skill.countDocuments({ status: 'approved' }),
    Session.countDocuments({ status: 'settled' }),
  ]);

  const data = { users, skills, sessionsCompleted };
  statsCache = { at: Date.now(), data };
  return res.status(200).json({ success: true, data });
});

export const publicRoutes = router;
