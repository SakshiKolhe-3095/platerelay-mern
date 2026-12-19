'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const User = require('../models/User');

const BCRYPT_ROUNDS = 10;

// Compared against when the email is unknown, so response time does not reveal
// whether an account exists.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwt_secret, {
    algorithm: 'HS256',
    expiresIn: env.jwt_expires_in,
  });
}

async function register({ password, ...profile }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  // A duplicate email raises Mongo error 11000, mapped to 409 by the error handler.
  const user = await User.create({ ...profile, passwordHash });
  return { user: user.toJSON(), token: signToken(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordOk = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  // One generic message for unknown email, wrong password and disabled account.
  if (!user || !passwordOk || !user.isActive) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  return { user: user.toJSON(), token: signToken(user) };
}

module.exports = { register, login, signToken };