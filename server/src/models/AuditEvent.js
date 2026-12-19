'use strict';

const mongoose = require('mongoose');
const { AUDIT_EVENT_TYPES, LISTING_STATUS } = require('../utils/constants');

const auditEventSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    // Who performed the action. null = system.
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // Which receiver the claim involved at that moment (for example a donor verifying a pickup).
    claimant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    type: { type: String, enum: [...AUDIT_EVENT_TYPES], required: true },
    fromStatus: { type: String, enum: Object.values(LISTING_STATUS), default: null },
    toStatus: { type: String, enum: Object.values(LISTING_STATUS), default: null },
    // Deliberately structured, not Mixed: never store pickup codes or secrets here.
    meta: {
      attemptNumber: { type: Number, min: 1 },
      note: { type: String, maxlength: 200 },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditEventSchema.index({ listing: 1, createdAt: 1 });

// Append-only at the model level. This blocks the Mongoose update and delete paths;
// it does not stop bulkWrite or direct driver access, so services must never expose
// update or delete operations on events.
const blocked = [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'findOneAndReplace',
  'replaceOne',
  'findOneAndDelete',
  'deleteOne',
  'deleteMany',
];
auditEventSchema.pre(blocked, function () {
  throw new Error('AuditEvent is append-only');
});
auditEventSchema.pre('save', function () {
  if (!this.isNew) throw new Error('AuditEvent is append-only');
});

module.exports = mongoose.model('AuditEvent', auditEventSchema);