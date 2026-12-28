import { User } from '../modules/users/user.model.js';
import { AppError } from '../utils/AppError.js';

export const requireRole = (...roles) => async (req, _res, next) => {
  if (!req.user?.id) {
    return next(new AppError('UNAUTHORIZED', 401, [], 'Authentication required'));
  }

  const user = await User.findById(req.user.id).select('role status').lean();
  if (!user || user.status !== 'active') {
    return next(new AppError('FORBIDDEN', 403, [], 'Account is not active'));
  }

  if (!roles.includes(user.role)) {
    return next(new AppError('FORBIDDEN', 403, [], 'Insufficient permissions'));
  }

  req.user.role = user.role;
  return next();
};
