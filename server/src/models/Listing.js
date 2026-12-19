'use strict';

const mongoose = require('mongoose');
const pointSchema = require('./pointSchema');
const {
  LISTING_STATUS,
  FOOD_CATEGORIES,
  DIETARY_TYPES,
  QUANTITY_UNITS,
  MAX_VERIFICATION_ATTEMPTS,
  URGENT_THRESHOLD_MS,
} = require('../utils/constants');

const listingSchema = new mongoose.Schema(
  {
    donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: [true, 'Title is required'], trim: true, minlength: 3, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    category: { type: String, enum: [...FOOD_CATEGORIES], required: true },
    dietary: { type: String, enum: [...DIETARY_TYPES], required: true },
    quantity: {
      amount: {
        type: Number,
        required: true,
        max: 10000,
        validate: { validator: (v) => v > 0, message: 'Quantity must be greater than 0' },
      },
      unit: { type: String, enum: [...QUANTITY_UNITS], required: true },
    },
    pickupAddress: { type: String, required: true, trim: true, maxlength: 200 },
    // Optional, for P1 nearby search. Left absent unless coordinates are supplied.
    location: { type: pointSchema, default: undefined },
    expiresAt: { type: Date, required: true },
    status: { type: String, enum: Object.values(LISTING_STATUS), default: LISTING_STATUS.AVAILABLE },
    claimedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    claimedAt: { type: Date, default: null },
    verificationAttempts: { type: Number, default: 0, min: 0, max: MAX_VERIFICATION_ATTEMPTS },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    id: false,
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

// Browse: available + not expired, sorted by expiry.
listingSchema.index({ status: 1, expiresAt: 1 });
// Donor dashboard.
listingSchema.index({ donor: 1, createdAt: -1 });
// Receiver dashboard.
listingSchema.index({ claimedBy: 1, status: 1 });
// P1 nearby search. 2dsphere skips documents without location.
listingSchema.index({ location: '2dsphere' });

// Effective expiry is computed from the clock, never from a timer.
listingSchema.virtual('isExpired').get(function () {
  return this.expiresAt instanceof Date && this.expiresAt.getTime() <= Date.now();
});

listingSchema.virtual('isUrgent').get(function () {
  if (this.status !== LISTING_STATUS.AVAILABLE || !(this.expiresAt instanceof Date)) return false;
  const remaining = this.expiresAt.getTime() - Date.now();
  return remaining > 0 && remaining <= URGENT_THRESHOLD_MS;
});

// One place defines "claimable / browsable" so browse and claim can never disagree.
listingSchema.statics.activeFilter = function (now = new Date()) {
  return { status: LISTING_STATUS.AVAILABLE, expiresAt: { $gt: now } };
};

listingSchema.pre('validate', function () {
  const needsClaimant = [LISTING_STATUS.CLAIMED, LISTING_STATUS.COMPLETED].includes(this.status);
  if (needsClaimant && !this.claimedBy) {
    this.invalidate('claimedBy', 'claimedBy is required when a listing is claimed or completed');
  }
});

module.exports = mongoose.model('Listing', listingSchema);