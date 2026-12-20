'use strict';

const express = require('express');
const controller = require('../controllers/stats.controller');
const authenticate = require('../middleware/auth');

const router = express.Router();

router.get('/public', controller.publicStats); // landing page, no login
router.get('/me', authenticate, controller.myStats);

module.exports = router;