'use strict';

const Listing = require('../models/Listing');
const { LISTING_STATUS, ROLES, QUANTITY_UNITS } = require('../utils/constants');

const { COMPLETED, AVAILABLE, EXPIRED } = LISTING_STATUS;

const zeroUnits = () => Object.fromEntries(QUANTITY_UNITS.map((u) => [u, 0]));
const zeroStatuses = () => Object.fromEntries(Object.values(LISTING_STATUS).map((s) => [s, 0]));

async function completedBreakdown(match) {
  const m = { ...match, status: COMPLETED };
  const [byUnit, byCategory] = await Promise.all([
    Listing.aggregate([
      { $match: m },
      { $group: { _id: '$quantity.unit', total: { $sum: '$quantity.amount' } } },
    ]),
    Listing.aggregate([
      { $match: m },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ]),
  ]);
  const quantityByUnit = zeroUnits();
  byUnit.forEach((r) => {
    quantityByUnit[r._id] = r.total;
  });
  return {
    quantityByUnit,
    completedByCategory: byCategory.map((r) => ({ category: r._id, count: r.count })),
  };
}

// Public: counts only, no user data.
async function publicStats() {
  const [completedDonations, activeListings, breakdown] = await Promise.all([
    Listing.countDocuments({ status: COMPLETED }),
    Listing.countDocuments(Listing.activeFilter()),
    completedBreakdown({}),
  ]);
  return { completedDonations, activeListings, ...breakdown };
}

// Personal: donors by donor, receivers by claimedBy.
async function myStats(user) {
  const match = user.role === ROLES.DONOR ? { donor: user._id } : { claimedBy: user._id };

  const [grouped, pastDue, breakdown] = await Promise.all([
    Listing.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    // 'available' in the database but already past expiry = effectively expired.
    Listing.countDocuments({ ...match, status: AVAILABLE, expiresAt: { $lte: new Date() } }),
    completedBreakdown(match),
  ]);

  const statusCounts = zeroStatuses();
  grouped.forEach((r) => {
    statusCounts[r._id] = r.count;
  });
  statusCounts[AVAILABLE] -= pastDue;
  statusCounts[EXPIRED] += pastDue;

  return {
    role: user.role,
    statusCounts,
    total: Object.values(statusCounts).reduce((a, b) => a + b, 0),
    ...breakdown,
  };
}

module.exports = { publicStats, myStats };