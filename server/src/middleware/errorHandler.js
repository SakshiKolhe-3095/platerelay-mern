'use strict';

const AppError = require('../utils/AppError');

function describe(err) {
  if (err instanceof AppError) {
    return { status: err.status, code: err.code, message: err.message, details: err.details };
  }

  // Zod validation failure
  if (err && err.name === 'ZodError' && Array.isArray(err.issues)) {
    return {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: err.issues.map((i) => ({
        field: i.path.join('.') || (Array.isArray(i.keys) ? i.keys.join(', ') : ''),
        message: i.message,
      })),
    };
  }

  // Mongoose schema validation failure
  if (err && err.name === 'ValidationError' && err.errors) {
    return {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    };
  }

  // Bad ObjectId and similar cast failures
  if (err && err.name === 'CastError') {
    return { status: 400, code: 'INVALID_ID', message: `Invalid value for ${err.path}` };
  }

  // Unique index violation
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0];
    if (field === 'email') {
      return { status: 409, code: 'EMAIL_TAKEN', message: 'Email is already registered' };
    }
    return { status: 409, code: 'DUPLICATE_KEY', message: 'A record with this value already exists' };
  }

  // body-parser problems
  if (err && err.type === 'entity.parse.failed') {
    return { status: 400, code: 'INVALID_JSON', message: 'Request body is not valid JSON' };
  }
  if (err && err.type === 'entity.too.large') {
    return { status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' };
  }

  // JWT problems that escape the auth middleware
  if (err && err.name === 'TokenExpiredError') {
    return { status: 401, code: 'TOKEN_EXPIRED', message: 'Session expired, please log in again' };
  }
  if (err && err.name === 'JsonWebTokenError') {
    return { status: 401, code: 'INVALID_TOKEN', message: 'Invalid authentication token' };
  }

  return { status: 500, code: 'INTERNAL_ERROR', message: 'Internal Server Error' };
}

// Four arguments: Express recognises this as the error handler.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const { status, code, message, details } = describe(err);

  if (status >= 500) {
    // Log the stack server-side only; never send it to the client.
    console.error(err && err.stack ? err.stack : err);
  }

  const isProd = process.env.NODE_ENV === 'production';
  const safeMessage = status >= 500 && isProd ? 'Internal Server Error' : message;

  const body = { success: false, error: { code, message: safeMessage } };
  if (details && status < 500) body.error.details = details;

  return res.status(status).json(body);
}

module.exports = errorHandler;