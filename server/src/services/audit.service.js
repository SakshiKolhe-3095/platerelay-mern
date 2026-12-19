'use strict';

const AuditEvent = require('../models/AuditEvent');

// Audit events are append-only: this module only ever creates them.
async function recordEvent({ listing, actor = null, claimant = null, type, fromStatus = null, toStatus = null, meta }, session) {
  const doc = { listing, actor, claimant, type, fromStatus, toStatus };
  if (meta) doc.meta = meta;
  // Array form is required when passing a session to create().
  await AuditEvent.create([doc], session ? { session } : {});
}

async function listForListing(listingId) {
  return AuditEvent.find({ listing: listingId }).sort({ createdAt: 1 }).lean();
}

module.exports = { recordEvent, listForListing };