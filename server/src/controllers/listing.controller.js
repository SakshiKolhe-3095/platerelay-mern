'use strict';

const listingService = require('../services/listing.service');

async function create(req, res) {
  const listing = await listingService.createListing(req.user._id, req.body);
  res.status(201).json({ success: true, data: { listing } });
}

async function browse(req, res) {
  const data = await listingService.browseListings(req.validated.query);
  res.status(200).json({ success: true, data });
}

async function mine(req, res) {
  const data = await listingService.listMine(req.user, req.validated.query);
  res.status(200).json({ success: true, data });
}

async function getOne(req, res) {
  const listing = await listingService.getListing(req.params.id, req.user);
  res.status(200).json({ success: true, data: { listing } });
}

async function update(req, res) {
  const listing = await listingService.updateListing(req.params.id, req.user._id, req.body);
  res.status(200).json({ success: true, data: { listing } });
}

async function cancel(req, res) {
  const listing = await listingService.cancelListing(req.params.id, req.user._id);
  res.status(200).json({ success: true, data: { listing } });
}

module.exports = { create, browse, mine, getOne, update, cancel };