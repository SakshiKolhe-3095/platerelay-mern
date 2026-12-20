'use strict';

const Listing = require('../models/Listing');
const AppError = require('../utils/AppError');
const { withTransaction } = require('../utils/transaction');
const { recordEvent } = require('./audit.service');
const { computePickupCode, codesMatch } = require('../utils/pickupCode');
const { LISTING_STATUS, MAX_VERIFICATION_ATTEMPTS } = require('../utils/constants');

const { AVAILABLE, CLAIMED, COMPLETED } = LISTING_STATUS;

const opts = (session, extra = {}) => ({ ...extra, ...(session ? { session } : {}) });
const sameId = (a, b) => a != null && b != null && String(a) === String(b);

// Explains why the conditional claim matched nothing.
async function explainClaimFailure(id) {
  const l = await Listing.findById(id).select('status');
  if (!l) return new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
  if (l.status === CLAIMED) {
    return new AppError(409, 'ALREADY_CLAIMED', 'Someone has already claimed this listing');
  }
  if (l.status === AVAILABLE) {
    return new AppError(409, 'LISTING_EXPIRED', 'This listing has expired');
  }
  return new AppError(409, 'LISTING_NOT_AVAILABLE', `This listing is ${l.status}`);
}

// ONE conditional update decides the winner. Filter: available AND not expired.
async function claimListing(id, receiverId) {
  return withTransaction(async (session) => {
    const now = new Date();
    const listing = await Listing.findOneAndUpdate(
      { _id: id, ...Listing.activeFilter(now) },
      {
        $set: {
          status: CLAIMED,
          claimedBy: receiverId,
          claimedAt: now, // part of the pickup code, so a new claim means a new code
          verificationAttempts: 0,
        },
      },
      opts(session, { returnDocument: 'after' })
    );
    if (!listing) throw await explainClaimFailure(id);

    await recordEvent(
      {
        listing: listing._id,
        actor: receiverId,
        claimant: receiverId,
        type: 'listing_claimed',
        fromStatus: AVAILABLE,
        toStatus: CLAIMED,
      },
      session
    );
    return listing.toJSON();
  });
}

async function explainReleaseFailure(id, receiverId) {
  const l = await Listing.findById(id).select('status claimedBy');
  if (!l) return new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
  if (l.status !== CLAIMED) return new AppError(409, 'NOT_CLAIMED', 'This listing is not currently claimed');
  if (!sameId(l.claimedBy, receiverId)) {
    return new AppError(403, 'FORBIDDEN', 'Only the receiver who claimed this listing can release it');
  }
  return new AppError(409, 'CLAIM_CHANGED', 'The claim changed, please refresh and try again');
}

// Release clears the claim and resets the attempt counter. A later claim gets a new
// claimedAt, so the old pickup code can never be used again.
async function releaseListing(id, receiverId) {
  return withTransaction(async (session) => {
    const listing = await Listing.findOneAndUpdate(
      { _id: id, status: CLAIMED, claimedBy: receiverId },
      { $set: { status: AVAILABLE, claimedBy: null, claimedAt: null, verificationAttempts: 0 } },
      opts(session, { returnDocument: 'after' })
    );
    if (!listing) throw await explainReleaseFailure(id, receiverId);

    await recordEvent(
      {
        listing: listing._id,
        actor: receiverId,
        claimant: receiverId,
        type: 'claim_released',
        fromStatus: CLAIMED,
        toStatus: AVAILABLE,
      },
      session
    );
    return listing.toJSON();
  });
}

// Only the receiver holding the claim can read the code. It is recomputed, never stored.
async function getPickupCode(id, receiverId) {
  const l = await Listing.findById(id).select('status claimedBy claimedAt expiresAt');
  if (!l) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
  if (!sameId(l.claimedBy, receiverId)) {
    throw new AppError(403, 'FORBIDDEN', 'Only the receiver who claimed this listing can see its code');
  }
  if (l.status !== CLAIMED) throw new AppError(409, 'NOT_CLAIMED', 'This listing is not currently claimed');
  if (l.expiresAt.getTime() <= Date.now()) {
    throw new AppError(409, 'LISTING_EXPIRED', 'This listing has expired');
  }
  return {
    code: computePickupCode(l._id, l.claimedAt),
    claimedAt: l.claimedAt,
    expiresAt: l.expiresAt,
  };
}

// Donor verifies the code. Returns the completed listing, or throws after the
// transaction has committed (a wrong attempt must stay recorded).
async function verifyPickup(id, donorId, submittedCode) {
  const outcome = await withTransaction(async (session) => {
    const now = new Date();
    const query = Listing.findById(id);
    if (session) query.session(session);
    const l = await query;

    // Checks before any write: throwing here changes nothing.
    if (!l) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
    if (!sameId(l.donor, donorId)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the donor of this listing can verify pickup');
    }
    if (l.status === COMPLETED) {
      throw new AppError(409, 'ALREADY_COMPLETED', 'This donation is already completed');
    }
    if (l.status !== CLAIMED) {
      throw new AppError(409, 'NOT_CLAIMED', 'This listing has not been claimed');
    }
    if (l.expiresAt.getTime() <= now.getTime()) {
      throw new AppError(409, 'LISTING_EXPIRED', 'This listing has expired');
    }
    if (l.verificationAttempts >= MAX_VERIFICATION_ATTEMPTS) {
      throw new AppError(423, 'VERIFICATION_LOCKED', 'Too many wrong attempts. The receiver must release and claim again.');
    }

    const expected = computePickupCode(l._id, l.claimedAt);

    if (codesMatch(submittedCode, expected)) {
      // The filter re-checks everything, including that this is still the SAME claim.
      const done = await Listing.findOneAndUpdate(
        {
          _id: l._id,
          donor: donorId,
          status: CLAIMED,
          claimedAt: l.claimedAt,
          expiresAt: { $gt: now },
          verificationAttempts: { $lt: MAX_VERIFICATION_ATTEMPTS },
        },
        { $set: { status: COMPLETED, completedAt: now } },
        opts(session, { returnDocument: 'after' })
      );
      if (!done) {
        throw new AppError(409, 'CLAIM_CHANGED', 'The claim changed while verifying, please refresh and try again');
      }
      await recordEvent(
        {
          listing: done._id,
          actor: donorId,
          claimant: l.claimedBy,
          type: 'listing_completed',
          fromStatus: CLAIMED,
          toStatus: COMPLETED,
        },
        session
      );
      return { ok: true, listing: done.toJSON() };
    }

    // Wrong code: atomic guarded increment. The $lt guard means concurrent wrong
    // attempts can never push the counter past the limit.
    const bumped = await Listing.findOneAndUpdate(
        {
        _id: l._id,
        donor: donorId,
        status: CLAIMED,
        claimedBy: l.claimedBy,
        claimedAt: l.claimedAt,
        expiresAt: { $gt: now },
        verificationAttempts: { $lt: MAX_VERIFICATION_ATTEMPTS },
      },
      { $inc: { verificationAttempts: 1 } },
      opts(session, { returnDocument: 'after' })
    );
    if (!bumped) {
      const again = await Listing.findById(id).select('status verificationAttempts expiresAt');
      if (again && again.expiresAt.getTime() <= now.getTime()) {
        throw new AppError(409, 'LISTING_EXPIRED', 'This listing has expired');
      }
      if (again && again.status === CLAIMED && again.verificationAttempts >= MAX_VERIFICATION_ATTEMPTS) {
        throw new AppError(423, 'VERIFICATION_LOCKED', 'Too many wrong attempts. The receiver must release and claim again.');
      }
      throw new AppError(409, 'CLAIM_CHANGED', 'The claim changed while verifying, please refresh and try again');
    }

    // Only the attempt number is logged. Neither the real nor the submitted code is stored.
    await recordEvent(
      {
        listing: bumped._id,
        actor: donorId,
        claimant: l.claimedBy,
        type: 'verification_failed',
        fromStatus: CLAIMED,
        toStatus: CLAIMED,
        meta: { attemptNumber: bumped.verificationAttempts },
      },
      session
    );
    return { ok: false, attemptsRemaining: MAX_VERIFICATION_ATTEMPTS - bumped.verificationAttempts };
  });

  if (!outcome.ok) {
    const message =
      outcome.attemptsRemaining === 0
        ? 'Incorrect code. Verification is now locked for this claim.'
        : `Incorrect code. ${outcome.attemptsRemaining} attempt(s) remaining.`;
    throw new AppError(400, 'INVALID_CODE', message, { attemptsRemaining: outcome.attemptsRemaining });
  }
  return outcome.listing;
}

module.exports = { claimListing, releaseListing, getPickupCode, verifyPickup };