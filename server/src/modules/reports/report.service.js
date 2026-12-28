import { AppError } from '../../utils/AppError.js';
import { cleanText } from '../../utils/sanitize.js';
import { User } from '../users/user.model.js';
import { Report } from './report.model.js';

export async function createReport(reporterId, { targetUserId, sessionId, reason, details }) {
  if (String(reporterId) === String(targetUserId)) {
    throw new AppError('VALIDATION_ERROR', 400, [], 'Cannot report yourself');
  }
  const targetExists = await User.exists({ _id: targetUserId });
  if (!targetExists) {
    throw new AppError('NOT_FOUND', 404, [], 'Target user not found');
  }

  const created = await Report.create({
    reporterId,
    targetUserId,
    sessionId: sessionId || undefined,
    reason,
    details: details ? cleanText(details) : undefined,
  });

  return {
    id: String(created._id),
    status: created.status,
    reason: created.reason,
    createdAt: created.createdAt,
  };
}
