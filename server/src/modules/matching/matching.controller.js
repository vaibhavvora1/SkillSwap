import * as matchingService from './matching.service.js';

export async function listMatches(req, res) {
  const { limit, cursor } = req.validated?.query ?? {};
  const result = await matchingService.getMatchesForUser(req.user.id, { limit, cursor });
  res.status(200).json({ success: true, data: result });
}
