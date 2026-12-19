'use strict';

const authService = require('../services/auth.service');

// Express 5 forwards rejected promises from async handlers to the error handler.
async function register(req, res) {
  const data = await authService.register(req.body);
  res.status(201).json({ success: true, data });
}

async function login(req, res) {
  const data = await authService.login(req.body);
  res.status(200).json({ success: true, data });
}

async function me(req, res) {
  res.status(200).json({ success: true, data: { user: req.user } });
}

module.exports = { register, login, me };