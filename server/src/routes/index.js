'use strict';

const express = require('express');
const authRoutes = require('./auth.routes');
const listingRoutes = require('./listing.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/listings', listingRoutes);
// Stage E adds GET /listings (browse). Stage F adds claim, release, pickup code.

module.exports = router;