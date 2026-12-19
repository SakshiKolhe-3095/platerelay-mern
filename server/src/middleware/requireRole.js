'use strict';

const AppError = require('../utils/AppError');

// Use after authenticate. The role comes from the database record, not from the token.
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new AppError(401, 'AUTH_REQUIRED', 'Authentication required'));
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have permission to do this'));
    }
    return next();
  };
}

module.exports = requireRole;