'use strict';

const statsService = require('../services/stats.service');

async function publicStats(req, res) {
  const data = await statsService.publicStats();
  res.status(200).json({ success: true, data });
}

async function myStats(req, res) {
  const data = await statsService.myStats(req.user);
  res.status(200).json({ success: true, data });
}

module.exports = { publicStats, myStats };