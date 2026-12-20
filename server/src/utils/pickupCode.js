'use strict';

const crypto = require('crypto');
const env = require('../config/env');

// Six digits derived from HMAC(secret, listingId + claimedAt). Nothing is stored:
// the receiver can fetch it again, and a new claim (new claimedAt) gives a new code.
function computePickupCode(listingId, claimedAt, secret = env.pickup_code_secret) {
  const ts = claimedAt instanceof Date ? claimedAt.getTime() : new Date(claimedAt).getTime();
  const mac = crypto
    .createHmac('sha256', secret)
    .update(`pickup:v1:${String(listingId)}:${ts}`)
    .digest();
  return String(mac.readUInt32BE(0) % 1000000).padStart(6, '0');
}

// Constant-time comparison so response time does not leak how many digits matched.
function codesMatch(submitted, expected) {
  const a = Buffer.from(String(submitted));
  const b = Buffer.from(String(expected));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

module.exports = { computePickupCode, codesMatch };