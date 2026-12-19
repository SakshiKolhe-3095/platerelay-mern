'use strict';

const mongoose = require('mongoose');

function transactionsUnsupported(err) {
  if (!err) return false;
  return (
    err.code === 20 ||
    err.codeName === 'IllegalOperation' ||
    /Transaction numbers are only allowed|replica set|transactions? (is|are) not supported/i.test(err.message || '')
  );
}

// Runs fn(session) inside a transaction. If the deployment does not support
// transactions, runs fn(null) once without one (the listing update is then the
// source of truth and the audit write follows it).
async function withTransaction(fn) {
  const session = await mongoose.startSession();
  try {
    let result;
    try {
      await session.withTransaction(async () => {
        result = await fn(session);
      });
      return result;
    } catch (err) {
      if (transactionsUnsupported(err)) return await fn(null);
      throw err;
    }
  } finally {
    await session.endSession();
  }
}

module.exports = { withTransaction };