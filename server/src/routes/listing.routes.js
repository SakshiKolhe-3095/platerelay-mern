'use strict';

const express = require('express');
const controller = require('../controllers/listing.controller');
const claimController = require('../controllers/claim.controller');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { ROLES } = require('../utils/constants');
const {
  createListingSchema,
  updateListingSchema,
  idParamSchema,
  mineQuerySchema,
  browseQuerySchema,
  verifyPickupSchema,
} = require('../validators/listing.schema');
const timelineController = require('../controllers/timeline.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', validate(browseQuerySchema, 'query'), controller.browse);
router.post('/', requireRole(ROLES.DONOR), validate(createListingSchema), controller.create);

// Must be registered before '/:id', or 'mine' would be treated as an id.
router.get('/mine', validate(mineQuerySchema, 'query'), controller.mine);

router.get('/:id', validate(idParamSchema, 'params'), controller.getOne);
router.patch(
  '/:id',
  requireRole(ROLES.DONOR),
  validate(idParamSchema, 'params'),
  validate(updateListingSchema),
  controller.update
);
router.post('/:id/cancel', requireRole(ROLES.DONOR), validate(idParamSchema, 'params'), controller.cancel);

// Claim flow
router.post('/:id/claim', requireRole(ROLES.RECEIVER), validate(idParamSchema, 'params'), claimController.claim);
router.post('/:id/release', requireRole(ROLES.RECEIVER), validate(idParamSchema, 'params'), claimController.release);
router.get('/:id/pickup-code', requireRole(ROLES.RECEIVER), validate(idParamSchema, 'params'), claimController.pickupCode);
router.post(
  '/:id/verify',
  requireRole(ROLES.DONOR),
  validate(idParamSchema, 'params'),
  validate(verifyPickupSchema),
  claimController.verify
);

router.get('/:id/events', validate(idParamSchema, 'params'), timelineController.events);

module.exports = router;