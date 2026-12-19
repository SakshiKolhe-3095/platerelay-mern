'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const mongoose = require('mongoose');
const User = require('../models/User');
const Listing = require('../models/Listing');
const AuditEvent = require('../models/AuditEvent');

jest.setTimeout(30000);

const HOUR = 60 * 60 * 1000;

const userData = (o = {}) => ({
  name: 'Asha Patil',
  email: 'asha@example.com',
  passwordHash: 'x'.repeat(60),
  role: 'donor',
  orgName: 'Green Kitchen',
  phone: '9876543210',
  address: 'Akurdi, Pune',
  ...o,
});

const listingData = (donor, o = {}) => ({
  donor,
  title: 'Veg biryani',
  category: 'prepared_meal',
  dietary: 'vegetarian',
  quantity: { amount: 20, unit: 'servings' },
  pickupAddress: 'Akurdi, Pune',
  expiresAt: new Date(Date.now() + 3 * HOUR),
  ...o,
});

const dbNameOf = (uri) => new URL(uri).pathname.replace(/^\//, '');

async function clean() {
  // Driver-level delete bypasses the append-only Mongoose hooks on purpose.
  await Promise.all([User, Listing, AuditEvent].map((M) => M.collection.deleteMany({})));
}

beforeAll(async () => {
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
  await Promise.all([User.init(), Listing.init(), AuditEvent.init()]);
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) await clean();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await clean();
});

describe('User', () => {
  test('creates a valid user and hides passwordHash', async () => {
    const u = await User.create(userData());
    expect(u.toJSON().passwordHash).toBeUndefined();
    expect((await User.findById(u._id)).passwordHash).toBeUndefined();
    expect((await User.findById(u._id).select('+passwordHash')).passwordHash).toBeDefined();
  });

  test('rejects duplicate email (case-insensitive)', async () => {
    await User.create(userData());
    await expect(User.create(userData({ email: 'ASHA@example.com' }))).rejects.toMatchObject({ code: 11000 });
  });

  test('rejects admin role and bad phone', async () => {
    await expect(User.create(userData({ role: 'admin' }))).rejects.toThrow(/validation/i);
    await expect(User.create(userData({ email: 'b@example.com', phone: '123' }))).rejects.toThrow(/validation/i);
  });
});

describe('Listing', () => {
  test('applies defaults and leaves location absent', async () => {
    const d = await User.create(userData());
    const l = await Listing.create(listingData(d._id));
    expect(l.status).toBe('available');
    expect(l.verificationAttempts).toBe(0);
    expect(l.claimedBy).toBeNull();
    expect(l.location).toBeUndefined();
  });

  test('rejects invalid enum and non-positive quantity', async () => {
    const d = await User.create(userData());
    await expect(Listing.create(listingData(d._id, { category: 'pizza' }))).rejects.toThrow(/validation/i);
    await expect(Listing.create(listingData(d._id, { quantity: { amount: 0, unit: 'kg' } }))).rejects.toThrow(/validation/i);
  });

  test('validates GeoJSON location', async () => {
    const d = await User.create(userData());
    const ok = await Listing.create(listingData(d._id, { location: { type: 'Point', coordinates: [73.77, 18.65] } }));
    expect(ok.location.coordinates).toEqual([73.77, 18.65]);
    await expect(
      Listing.create(listingData(d._id, { location: { type: 'Point', coordinates: [73.77, 100] } }))
    ).rejects.toThrow(/validation/i);
  });

  test('claimed listing requires claimedBy', async () => {
    const d = await User.create(userData());
    await expect(Listing.create(listingData(d._id, { status: 'claimed' }))).rejects.toThrow(/claimedBy/);
  });

  test('activeFilter returns only available, unexpired listings', async () => {
    const d = await User.create(userData());
    const r = await User.create(userData({ email: 'r@example.com', role: 'receiver' }));
    await Listing.create(listingData(d._id, { title: 'Fresh available' }));
    await Listing.create(listingData(d._id, { title: 'Past expiry', expiresAt: new Date(Date.now() - HOUR) }));
    await Listing.create(listingData(d._id, { title: 'Claimed one', status: 'claimed', claimedBy: r._id, claimedAt: new Date() }));
    await Listing.create(listingData(d._id, { title: 'Cancelled one', status: 'cancelled' }));
    const found = await Listing.find(Listing.activeFilter());
    expect(found.map((l) => l.title)).toEqual(['Fresh available']);
  });

  test('isUrgent only within 2 hours and while available', () => {
    const id = new mongoose.Types.ObjectId();
    expect(new Listing(listingData(id, { expiresAt: new Date(Date.now() + HOUR) })).isUrgent).toBe(true);
    expect(new Listing(listingData(id, { expiresAt: new Date(Date.now() + 3 * HOUR) })).isUrgent).toBe(false);
    expect(new Listing(listingData(id, { expiresAt: new Date(Date.now() - HOUR) })).isUrgent).toBe(false);
  });

  test('has the planned indexes', async () => {
    const keys = (await Listing.collection.indexes()).map((i) => JSON.stringify(i.key));
    expect(keys).toContain(JSON.stringify({ status: 1, expiresAt: 1 }));
    expect(keys).toContain(JSON.stringify({ donor: 1, createdAt: -1 }));
    expect(keys).toContain(JSON.stringify({ claimedBy: 1, status: 1 }));
    expect(keys).toContain(JSON.stringify({ location: '2dsphere' }));
  });
});

describe('AuditEvent', () => {
  test('creates an event with actor and claimant, and rejects invalid type', async () => {
    const id = new mongoose.Types.ObjectId();
    const actor = new mongoose.Types.ObjectId();
    const claimant = new mongoose.Types.ObjectId();
    const e = await AuditEvent.create({ listing: id, actor, claimant, type: 'listing_completed', toStatus: 'completed' });
    expect(e.createdAt).toBeDefined();
    expect(String(e.claimant)).toBe(String(claimant));
    await expect(AuditEvent.create({ listing: id, type: 'hacked' })).rejects.toThrow(/validation/i);
  });

  test('is append-only', async () => {
    const e = await AuditEvent.create({ listing: new mongoose.Types.ObjectId(), type: 'listing_created' });
    await expect(AuditEvent.updateOne({ _id: e._id }, { type: 'listing_cancelled' }).exec()).rejects.toThrow(/append-only/);
    await expect(AuditEvent.deleteOne({ _id: e._id }).exec()).rejects.toThrow(/append-only/);
    e.type = 'listing_cancelled';
    await expect(e.save()).rejects.toThrow(/append-only/);
  });
});