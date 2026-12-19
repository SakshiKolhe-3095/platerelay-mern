'use strict';

const ROLES = Object.freeze({ DONOR: 'donor', RECEIVER: 'receiver' });

const LISTING_STATUS = Object.freeze({
  AVAILABLE: 'available',
  CLAIMED: 'claimed',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
});

const FOOD_CATEGORIES = Object.freeze(['produce', 'bakery', 'prepared_meal', 'dairy', 'packaged', 'other']);
const DIETARY_TYPES = Object.freeze(['vegetarian', 'vegan', 'non_vegetarian', 'gluten_free', 'other']);
const QUANTITY_UNITS = Object.freeze(['servings', 'kg', 'items']);

const AUDIT_EVENT_TYPES = Object.freeze([
  'listing_created',
  'listing_updated',
  'listing_claimed',
  'claim_released',
  'verification_failed',
  'listing_completed',
  'listing_cancelled',
  'listing_expired',
]);

const MAX_VERIFICATION_ATTEMPTS = 5;
const URGENT_THRESHOLD_MS = 2 * 60 * 60 * 1000;

module.exports = {
  ROLES,
  LISTING_STATUS,
  FOOD_CATEGORIES,
  DIETARY_TYPES,
  QUANTITY_UNITS,
  AUDIT_EVENT_TYPES,
  MAX_VERIFICATION_ATTEMPTS,
  URGENT_THRESHOLD_MS,
};