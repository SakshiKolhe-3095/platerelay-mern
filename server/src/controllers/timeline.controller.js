'use strict';

const timelineService = require('../services/timeline.service');

async function events(req, res) {
  const items = await timelineService.getTimeline(req.params.id, req.user);
  res.status(200).json({ success: true, data: { events: items } });
}

module.exports = { events };