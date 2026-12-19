'use strict';

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const User = require('../models/User');

// Verifies the Bearer token, then loads the user fresh from the database so that
// deactivation and role changes take effect immediately.
async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new AppError(401, 'AUTH_REQUIRED', 'Authentication required'));
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwt_secret, { algorithms: ['HS256'] });
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError(401, 'TOKEN_EXPIRED', 'Session expired, please log in again'));
    }
    return next(new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token'));
  }

  // A valid signature does not guarantee a usable payload: require a Mongo ObjectId string.
  if (!payload || typeof payload.sub !== 'string' || !/^[a-f0-9]{24}$/i.test(payload.sub)) {
    return next(new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token'));
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    return next(new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token'));
  }

  req.user = user;
  return next();
}

module.exports = authenticate;