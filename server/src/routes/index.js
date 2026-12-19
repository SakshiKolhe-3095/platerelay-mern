'use strict';

const express = require('express');
const authRoutes = require('./auth.routes');

const router = express.Router();

router.use('/auth', authRoutes);
// Stage D onwards: router.use('/listings', ...), router.use('/stats', ...)

module.exports = router;