const express = require('express');
const router = express.Router();

router.get('/health', (req, res) => {
  res.status(200).json({ ok: true, env: process.env.NODE_ENV || 'development' });
});

module.exports = router;
