'use strict';

const Listing = require('../models/Listing');
const AuditEvent = require('../models/AuditEvent');
const AppError = require('../utils/AppError');

const sameId = (a, b) => a != null && b != null && String(a) === String(b);

// Donor sees the whole history. Anyone else sees only events they took part in,
// and a listing they never touched looks like it does not exist.
async function getTimeline(listingId, user) {
  const listing = await Listing.findById(listingId).select('donor');
  if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');

  const isDonor = sameId(listing.donor, user._id);
  const filter = isDonor
    ? { listing: listingId }
    : { listing: listingId, $or: [{ actor: user._id }, { claimant: user._id }] };

  const events = await AuditEvent.find(filter)
    .sort({ createdAt: 1, _id: 1 })
    .populate('actor', 'name orgName role')
    .lean();

  if (!isDonor && events.length === 0) {
    throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
  }

  return events.map((e) => ({
    _id: e._id,
    type: e.type,
    fromStatus: e.fromStatus,
    toStatus: e.toStatus,
    at: e.createdAt,
    actor: e.actor ? { name: e.actor.name, orgName: e.actor.orgName, role: e.actor.role } : null,
    attemptNumber: e.meta && e.meta.attemptNumber ? e.meta.attemptNumber : undefined,
  }));
}

module.exports = { getTimeline };