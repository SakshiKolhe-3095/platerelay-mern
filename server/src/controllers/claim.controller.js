'use strict';

const claimService = require('../services/claim.service');

async function claim(req, res) {
  const listing = await claimService.claimListing(req.params.id, req.user._id);
  res.status(200).json({ success: true, data: { listing } });
}

async function release(req, res) {
  const listing = await claimService.releaseListing(req.params.id, req.user._id);
  res.status(200).json({ success: true, data: { listing } });
}

async function pickupCode(req, res) {
  const data = await claimService.getPickupCode(req.params.id, req.user._id);
  res.set('Cache-Control', 'no-store'); // never cache the code
  res.status(200).json({ success: true, data });
}

async function verify(req, res) {
  const listing = await claimService.verifyPickup(req.params.id, req.user._id, req.body.code);
  res.status(200).json({ success: true, data: { listing } });
}

module.exports = { claim, release, pickupCode, verify };