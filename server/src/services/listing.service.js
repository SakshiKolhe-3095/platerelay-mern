'use strict';

const Listing = require('../models/Listing');
const AppError = require('../utils/AppError');
const { withTransaction } = require('../utils/transaction');
const { recordEvent } = require('./audit.service');
const { LISTING_STATUS, ROLES, URGENT_THRESHOLD_MS } = require('../utils/constants');

const opts = (session, extra = {}) => ({ ...extra, ...(session ? { session } : {}) });

const sameId = (a, b) => a != null && b != null && String(a) === String(b);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Explains why a conditional update matched nothing.
async function explainFailure(id, donorId, action) {
  const l = await Listing.findById(id).select('donor status expiresAt');
  if (!l) return new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
  if (!sameId(l.donor, donorId)) {
    return new AppError(403, 'FORBIDDEN', 'You can only manage your own listings');
  }
  if (l.status !== LISTING_STATUS.AVAILABLE) {
    return new AppError(409, 'LISTING_NOT_AVAILABLE', `Listing is ${l.status} and cannot be ${action}`);
  }
  return new AppError(409, 'LISTING_NOT_EDITABLE', `Listing cannot be ${action} because it has expired`);
}

async function createListing(donorId, data) {
  return withTransaction(async (session) => {
    const [listing] = await Listing.create([{ ...data, donor: donorId }], opts(session));
    await recordEvent(
      {
        listing: listing._id,
        actor: donorId,
        type: 'listing_created',
        fromStatus: null,
        toStatus: LISTING_STATUS.AVAILABLE,
      },
      session
    );
    return listing.toJSON();
  });
}

async function updateListing(id, donorId, changes) {
  return withTransaction(async (session) => {
    const listing = await Listing.findOneAndUpdate(
      {
        _id: id,
        donor: donorId,
        status: LISTING_STATUS.AVAILABLE,
        expiresAt: { $gt: new Date() },
      },
      { $set: changes },
      opts(session, { returnDocument: 'after', runValidators: true })
    );
    if (!listing) throw await explainFailure(id, donorId, 'edited');

    await recordEvent(
      {
        listing: listing._id,
        actor: donorId,
        type: 'listing_updated',
        fromStatus: LISTING_STATUS.AVAILABLE,
        toStatus: LISTING_STATUS.AVAILABLE,
        meta: { note: `Updated: ${Object.keys(changes).join(', ')}`.slice(0, 200) },
      },
      session
    );
    return listing.toJSON();
  });
}

async function cancelListing(id, donorId) {
  return withTransaction(async (session) => {
    const listing = await Listing.findOneAndUpdate(
      {
        _id: id,
        donor: donorId,
        status: LISTING_STATUS.AVAILABLE,
        expiresAt: { $gt: new Date() },
      },
      { $set: { status: LISTING_STATUS.CANCELLED, cancelledAt: new Date() } },
      opts(session, { returnDocument: 'after' })
    );
    if (!listing) throw await explainFailure(id, donorId, 'cancelled');

    await recordEvent(
      {
        listing: listing._id,
        actor: donorId,
        type: 'listing_cancelled',
        fromStatus: LISTING_STATUS.AVAILABLE,
        toStatus: LISTING_STATUS.CANCELLED,
      },
      session
    );
    return listing.toJSON();
  });
}

// Available listings are visible to any signed-in user. Anything else is visible only
// to its donor and its claimant. Donor contact details go to the two involved parties.
async function getListing(id, user) {
  const listing = await Listing.findById(id)
    .populate('donor', 'name orgName phone address')
    .populate('claimedBy', 'name orgName phone');
  if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');

  const isDonor = sameId(listing.donor && listing.donor._id, user._id);
  const isClaimant = sameId(listing.claimedBy && listing.claimedBy._id, user._id);
  const involved = isDonor || isClaimant;

  if (listing.status !== LISTING_STATUS.AVAILABLE && !involved) {
    throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
  }

  const json = listing.toJSON();
  if (!involved) {
    json.donor = { _id: listing.donor._id, name: listing.donor.name, orgName: listing.donor.orgName };
    delete json.claimedBy;
    delete json.claimedAt;
    delete json.verificationAttempts;
  }
  return json;
}


// Donors see their own listings (with claimant details); receivers see listings they hold.
async function listMine(user, { status, page, limit }) {
  const isDonor = user.role === ROLES.DONOR;
  const filter = isDonor
    ? { donor: user._id }
    : { claimedBy: user._id };

  const now = new Date();

  // Treat available listings past their expiry time as expired.
  if (status === 'expired') {
    filter.$or = [
      { status: 'expired' },
      { status: 'available', expiresAt: { $lte: now } },
    ];
  } else if (status === 'available') {
    filter.status = 'available';
    filter.expiresAt = { $gt: now };
  } else if (status) {
    filter.status = status;
  }

  const query = Listing.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  if (isDonor) query.populate('claimedBy', 'name orgName phone');
  else query.populate('donor', 'name orgName phone address');

  const [docs, total] = await Promise.all([
    query.exec(),
    Listing.countDocuments(filter),
  ]);

  const items = docs.map((d) => {
    const item = d.toJSON();

    if (item.status === 'available' && new Date(item.expiresAt) <= now) {
      item.status = 'expired';
    }

    return item;
  });

  return { items, page, limit, total };
}


 // Browse: only available, unexpired listings. Expiry is enforced in the query itself
// (Listing.activeFilter), so no background job is needed for correctness.
async function browseListings({ q, category, dietary, urgent, sort, page, limit }) {
  const now = new Date();
  const filter = Listing.activeFilter(now);

  if (category) filter.category = category;
  if (dietary) filter.dietary = dietary;

  // User input is escaped, so characters like .* are treated literally.
  if (q) filter.title = { $regex: escapeRegex(q), $options: 'i' };

  if (urgent) {
    filter.expiresAt = {
      $gt: now,
      $lte: new Date(now.getTime() + URGENT_THRESHOLD_MS),
    };
  }

  // _id is a tiebreaker so pagination is stable.
  const sortSpec = sort === 'newest'
    ? { createdAt: -1, _id: 1 }
    : { expiresAt: 1, _id: 1 };

  const [docs, total] = await Promise.all([
    Listing.find(filter)
      .sort(sortSpec)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('donor', 'name orgName'),
    Listing.countDocuments(filter),
  ]);

  const items = docs.map((d) => {
    const item = d.toJSON();

    // Never expose private claim or verification fields in browse results.
    delete item.claimedBy;
    delete item.claimedAt;
    delete item.verificationAttempts;

    return item;
  });

  return { items, page, limit, total };

}


module.exports = { createListing, updateListing, cancelListing, getListing, listMine, browseListings };
