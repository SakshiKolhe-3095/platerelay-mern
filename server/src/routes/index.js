'use strict';

const express = require('express');
const authRoutes = require('./auth.routes');
const listingRoutes = require('./listing.routes');
const statsRoutes = require('./stats.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/listings', listingRoutes);
router.use('/stats', statsRoutes);

module.exports = router;