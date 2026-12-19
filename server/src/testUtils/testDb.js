'use strict';

const path = require('path');
// Load env before anything that reads it (must run before requiring app).
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const mongoose = require('mongoose');

const dbNameOf = (uri) => new URL(uri).pathname.replace(/^\//, '');

async function connectTestDb() {
  const mainUri = process.env.MONGODB_URI;
  const testUri = process.env.MONGODB_TEST_URI;
  if (!testUri) throw new Error('MONGODB_TEST_URI is not set');
  if (testUri === mainUri) throw new Error('Refusing to run: test URI equals main URI');
  if (mainUri && dbNameOf(testUri) === dbNameOf(mainUri)) {
    throw new Error('Refusing to run: test and main URIs name the same database');
  }
  await mongoose.connect(testUri);
  if (!/test/i.test(mongoose.connection.name)) {
    const name = mongoose.connection.name;
    await mongoose.disconnect();
    throw new Error(`Refusing to run: database "${name}" does not look like a test database`);
  }
}

// Driver-level delete bypasses the append-only Mongoose hooks on purpose.
async function clearCollections(...models) {
  await Promise.all(models.map((M) => M.collection.deleteMany({})));
}

async function disconnectTestDb() {
  await mongoose.disconnect();
}

module.exports = { connectTestDb, clearCollections, disconnectTestDb };