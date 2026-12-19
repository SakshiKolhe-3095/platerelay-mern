'use strict';

const { connectTestDb, clearCollections, disconnectTestDb } = require('../testUtils/testDb');
const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const Listing = require('../models/Listing');
const AuditEvent = require('../models/AuditEvent');

jest.setTimeout(30000);

const HOUR = 60 * 60 * 1000;

let n = 0;
async function makeUser(role) {
  n += 1;
  const res = await request(app).post('/api/auth/register').send({
    name: `User ${n}`,
    email: `user${n}@example.com`,
    password: 'Passw0rd!x',
    role,
    orgName: `Org ${n}`,
    phone: '9876543210',
    address: 'Pune',
  });
  return { id: res.body.data.user._id, token: res.body.data.token };
}

const bearer = (t) => ({ Authorization: `Bearer ${t}` });

const listingBody = (o = {}) => ({
  title: 'Veg biryani',
  category: 'prepared_meal',
  dietary: 'vegetarian',
  quantity: { amount: 20, unit: 'servings' },
  pickupAddress: 'Akurdi, Pune',
  expiresAt: new Date(Date.now() + 3 * HOUR).toISOString(),
  ...o,
});

const create = (u, o) => request(app).post('/api/listings').set(bearer(u.token)).send(listingBody(o));
const getOne = (u, id) => request(app).get(`/api/listings/${id}`).set(bearer(u.token));
const patch = (u, id, body) => request(app).patch(`/api/listings/${id}`).set(bearer(u.token)).send(body);
const cancel = (u, id) => request(app).post(`/api/listings/${id}/cancel`).set(bearer(u.token));
const mine = (u, qs = '') => request(app).get(`/api/listings/mine${qs}`).set(bearer(u.token));

beforeAll(async () => {
  await connectTestDb();
  await Promise.all([User.init(), Listing.init(), AuditEvent.init()]);
});
afterAll(async () => {
  await clearCollections(User, Listing, AuditEvent);
  await disconnectTestDb();
});
beforeEach(async () => {
  await clearCollections(User, Listing, AuditEvent);
});

describe('POST /api/listings', () => {
  test('a donor creates a listing', async () => {
    const donor = await makeUser('donor');
    const res = await create(donor);
    expect(res.status).toBe(201);
    expect(res.body.data.listing.status).toBe('available');
    expect(res.body.data.listing.donor).toBe(donor.id);
    expect(res.body.data.listing.verificationAttempts).toBe(0);
  });

  test('writes a listing_created audit event', async () => {
    const donor = await makeUser('donor');
    const res = await create(donor);
    const events = await AuditEvent.find({ listing: res.body.data.listing._id });
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('listing_created');
    expect(events[0].toStatus).toBe('available');
    expect(String(events[0].actor)).toBe(donor.id);
  });

  test('a receiver cannot create (403)', async () => {
    const receiver = await makeUser('receiver');
    expect((await create(receiver)).status).toBe(403);
  });

  test('requires authentication (401)', async () => {
    const res = await request(app).post('/api/listings').send(listingBody());
    expect(res.status).toBe(401);
  });

  test('rejects an expiry in the past', async () => {
    const donor = await makeUser('donor');
    const res = await create(donor, { expiresAt: new Date(Date.now() - HOUR).toISOString() });
    expect(res.status).toBe(400);
    expect(res.body.error.details.some((d) => d.field === 'expiresAt')).toBe(true);
  });

  test('rejects an expiry more than 48 hours away', async () => {
    const donor = await makeUser('donor');
    const res = await create(donor, { expiresAt: new Date(Date.now() + 49 * HOUR).toISOString() });
    expect(res.status).toBe(400);
  });

  test('rejects a zero quantity', async () => {
    const donor = await makeUser('donor');
    const res = await create(donor, { quantity: { amount: 0, unit: 'kg' } });
    expect(res.status).toBe(400);
    expect(res.body.error.details.some((d) => d.field === 'quantity.amount')).toBe(true);
  });

  test('rejects an invalid category', async () => {
    const donor = await makeUser('donor');
    expect((await create(donor, { category: 'pizza' })).status).toBe(400);
  });

  test('rejects fields the client must not set', async () => {
    const donor = await makeUser('donor');
    const res = await create(donor, { status: 'claimed', claimedBy: donor.id });
    expect(res.status).toBe(400);
    expect(await Listing.countDocuments()).toBe(0);
  });

  test('rejects an operator object instead of a string', async () => {
    const donor = await makeUser('donor');
    const res = await create(donor, { title: { $gt: '' } });
    expect(res.status).toBe(400);
  });

  test('accepts and validates an optional location', async () => {
    const donor = await makeUser('donor');
    const ok = await create(donor, { location: { type: 'Point', coordinates: [73.77, 18.65] } });
    expect(ok.status).toBe(201);
    expect(ok.body.data.listing.location.coordinates).toEqual([73.77, 18.65]);
    const bad = await create(donor, { location: { type: 'Point', coordinates: [200, 10] } });
    expect(bad.status).toBe(400);
  });
});

describe('GET /api/listings/mine', () => {
  test('a donor sees only their own listings', async () => {
    const d1 = await makeUser('donor');
    const d2 = await makeUser('donor');
    await create(d1, { title: 'Mine one' });
    await create(d2, { title: 'Not mine' });
    const res = await mine(d1);
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(1);
    expect(res.body.data.items[0].title).toBe('Mine one');
  });

  test('a receiver with no claims gets an empty list', async () => {
    const donor = await makeUser('donor');
    const receiver = await makeUser('receiver');
    await create(donor);
    const res = await mine(receiver);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toEqual([]);
    expect(res.body.data.total).toBe(0);
  });

  test('rejects an invalid status filter', async () => {
    const donor = await makeUser('donor');
    expect((await mine(donor, '?status=bogus')).status).toBe(400);
  });
});

describe('GET /api/listings/:id', () => {
  test('a receiver sees an available listing without donor contact details', async () => {
    const donor = await makeUser('donor');
    const receiver = await makeUser('receiver');
    const { body } = await create(donor);
    const res = await getOne(receiver, body.data.listing._id);
    expect(res.status).toBe(200);
    expect(res.body.data.listing.donor.orgName).toBeDefined();
    expect(res.body.data.listing.donor.phone).toBeUndefined();
    expect(res.body.data.listing.verificationAttempts).toBeUndefined();
  });

  test('the donor sees their own listing with full detail', async () => {
    const donor = await makeUser('donor');
    const { body } = await create(donor);
    const res = await getOne(donor, body.data.listing._id);
    expect(res.status).toBe(200);
    expect(res.body.data.listing.donor.phone).toBeDefined();
    expect(res.body.data.listing.verificationAttempts).toBe(0);
  });

  test('a claimed listing is hidden from uninvolved users', async () => {
    const donor = await makeUser('donor');
    const claimant = await makeUser('receiver');
    const other = await makeUser('receiver');
    const { body } = await create(donor);
    const id = body.data.listing._id;
    await Listing.updateOne({ _id: id }, { status: 'claimed', claimedBy: claimant.id, claimedAt: new Date() });
    expect((await getOne(other, id)).status).toBe(404);
  });

  test('the claimant sees the donor contact details', async () => {
    const donor = await makeUser('donor');
    const claimant = await makeUser('receiver');
    const { body } = await create(donor);
    const id = body.data.listing._id;
    await Listing.updateOne({ _id: id }, { status: 'claimed', claimedBy: claimant.id, claimedAt: new Date() });
    const res = await getOne(claimant, id);
    expect(res.status).toBe(200);
    expect(res.body.data.listing.donor.phone).toBeDefined();
  });

  test('rejects a malformed id with 400', async () => {
    const donor = await makeUser('donor');
    expect((await getOne(donor, 'not-an-id')).status).toBe(400);
  });

  test('returns 404 for an unknown id', async () => {
    const donor = await makeUser('donor');
    expect((await getOne(donor, '64b7f0f0f0f0f0f0f0f0f0f0')).status).toBe(404);
  });
});

describe('PATCH /api/listings/:id', () => {
  test('the donor edits an available listing and an event is written', async () => {
    const donor = await makeUser('donor');
    const { body } = await create(donor);
    const id = body.data.listing._id;
    const res = await patch(donor, id, { title: 'Updated biryani' });
    expect(res.status).toBe(200);
    expect(res.body.data.listing.title).toBe('Updated biryani');
    expect(await AuditEvent.countDocuments({ listing: id, type: 'listing_updated' })).toBe(1);
  });

  test('another donor cannot edit (403)', async () => {
    const d1 = await makeUser('donor');
    const d2 = await makeUser('donor');
    const { body } = await create(d1);
    expect((await patch(d2, body.data.listing._id, { title: 'Hijacked' })).status).toBe(403);
  });

  test('a receiver cannot edit (403)', async () => {
    const donor = await makeUser('donor');
    const receiver = await makeUser('receiver');
    const { body } = await create(donor);
    expect((await patch(receiver, body.data.listing._id, { title: 'Nope nope' })).status).toBe(403);
  });

  test('a claimed listing cannot be edited (409)', async () => {
    const donor = await makeUser('donor');
    const claimant = await makeUser('receiver');
    const { body } = await create(donor);
    const id = body.data.listing._id;
    await Listing.updateOne({ _id: id }, { status: 'claimed', claimedBy: claimant.id, claimedAt: new Date() });
    const res = await patch(donor, id, { title: 'Too late' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LISTING_NOT_AVAILABLE');
  });

  test('rejects an empty update', async () => {
    const donor = await makeUser('donor');
    const { body } = await create(donor);
    expect((await patch(donor, body.data.listing._id, {})).status).toBe(400);
  });

  test('rejects an attempt to change status', async () => {
    const donor = await makeUser('donor');
    const { body } = await create(donor);
    const res = await patch(donor, body.data.listing._id, { status: 'completed' });
    expect(res.status).toBe(400);
    expect((await Listing.findById(body.data.listing._id)).status).toBe('available');
  });

  test('rejects an expiry in the past', async () => {
    const donor = await makeUser('donor');
    const { body } = await create(donor);
    const res = await patch(donor, body.data.listing._id, { expiresAt: new Date(Date.now() - HOUR).toISOString() });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/listings/:id/cancel', () => {
  test('the donor cancels, the record is kept, and an event is written', async () => {
    const donor = await makeUser('donor');
    const { body } = await create(donor);
    const id = body.data.listing._id;
    const res = await cancel(donor, id);
    expect(res.status).toBe(200);
    expect(res.body.data.listing.status).toBe('cancelled');
    expect(res.body.data.listing.cancelledAt).toBeTruthy();
    expect(await Listing.countDocuments({ _id: id })).toBe(1);
    const ev = await AuditEvent.findOne({ listing: id, type: 'listing_cancelled' });
    expect(ev.fromStatus).toBe('available');
    expect(ev.toStatus).toBe('cancelled');
  });

  test('cancelling twice returns 409', async () => {
    const donor = await makeUser('donor');
    const { body } = await create(donor);
    const id = body.data.listing._id;
    await cancel(donor, id);
    const res = await cancel(donor, id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LISTING_NOT_AVAILABLE');
  });

  test('another donor cannot cancel (403)', async () => {
    const d1 = await makeUser('donor');
    const d2 = await makeUser('donor');
    const { body } = await create(d1);
    expect((await cancel(d2, body.data.listing._id)).status).toBe(403);
  });

  test('a claimed listing cannot be cancelled (409)', async () => {
    const donor = await makeUser('donor');
    const claimant = await makeUser('receiver');
    const { body } = await create(donor);
    const id = body.data.listing._id;
    await Listing.updateOne({ _id: id }, { status: 'claimed', claimedBy: claimant.id, claimedAt: new Date() });
    expect((await cancel(donor, id)).status).toBe(409);
  });

    test('an expired listing cannot be cancelled (409)', async () => {
    const donor = await makeUser('donor');
    const { body } = await create(donor);
    const id = body.data.listing._id;
    await Listing.updateOne({ _id: id }, { expiresAt: new Date(Date.now() - HOUR) });
    const res = await cancel(donor, id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LISTING_NOT_EDITABLE');
  });
  
});