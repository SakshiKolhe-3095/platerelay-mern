'use strict';

const { connectTestDb, clearCollections, disconnectTestDb } = require('../testUtils/testDb');
const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const Listing = require('../models/Listing');
const AuditEvent = require('../models/AuditEvent');

jest.setTimeout(60000);

const HOUR = 60 * 60 * 1000;
const bearer = (t) => ({ Authorization: `Bearer ${t}` });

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

const make = (donorId, o = {}) =>
  Listing.create({
    donor: donorId,
    title: 'Veg biryani',
    category: 'prepared_meal',
    dietary: 'vegetarian',
    quantity: { amount: 10, unit: 'servings' },
    pickupAddress: 'Pune',
    expiresAt: new Date(Date.now() + 5 * HOUR),
    ...o,
  });

const done = (donorId, receiverId, o) =>
  make(donorId, {
    status: 'completed',
    claimedBy: receiverId,
    claimedAt: new Date(Date.now() - 2 * HOUR),
    completedAt: new Date(Date.now() - HOUR),
    expiresAt: new Date(Date.now() - 30 * 60 * 1000),
    ...o,
  });

let donor;
let receiver;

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
  donor = await makeUser('donor');
  receiver = await makeUser('receiver');
});

async function fixtures() {
  await done(donor.id, receiver.id, { quantity: { amount: 20, unit: 'servings' }, category: 'prepared_meal' });
  await done(donor.id, receiver.id, { quantity: { amount: 10, unit: 'servings' }, category: 'bakery' });
  await done(donor.id, receiver.id, { quantity: { amount: 5, unit: 'kg' }, category: 'produce' });
  await make(donor.id); // available, active
  await make(donor.id, { expiresAt: new Date(Date.now() - HOUR) }); // available but past expiry
  await make(donor.id, { status: 'cancelled' });
}

describe('GET /api/stats/public', () => {
  test('needs no login and totals only completed donations', async () => {
    await fixtures();
    const res = await request(app).get('/api/stats/public');
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.completedDonations).toBe(3);
    expect(d.activeListings).toBe(1);
    expect(d.quantityByUnit).toEqual({ servings: 30, kg: 5, items: 0 });
    expect(d.completedByCategory).toEqual(
      expect.arrayContaining([
        { category: 'prepared_meal', count: 1 },
        { category: 'bakery', count: 1 },
        { category: 'produce', count: 1 },
      ])
    );
  });

  test('returns zeros on an empty database and no user data', async () => {
    const res = await request(app).get('/api/stats/public');
    expect(res.status).toBe(200);
    expect(res.body.data.completedDonations).toBe(0);
    expect(res.body.data.quantityByUnit).toEqual({ servings: 0, kg: 0, items: 0 });
    expect(JSON.stringify(res.body)).not.toMatch(/email|phone|passwordHash/);
  });
});

describe('GET /api/stats/me', () => {
  const me = (u) => request(app).get('/api/stats/me').set(bearer(u.token));

  test('requires login', async () => {
    expect((await request(app).get('/api/stats/me')).status).toBe(401);
  });

  test('donor sees own statuses; past-due available counts as expired', async () => {
    await fixtures();
    const other = await makeUser('donor');
    await make(other.id); // must not be counted for donor
    const d = (await me(donor)).body.data;
    expect(d.statusCounts).toMatchObject({ available: 1, completed: 3, cancelled: 1, expired: 1, claimed: 0 });
    expect(d.total).toBe(6);
    expect(d.quantityByUnit).toEqual({ servings: 30, kg: 5, items: 0 });
  });

  test('receiver sees only listings they claimed', async () => {
    await fixtures();
    const d = (await me(receiver)).body.data;
    expect(d.role).toBe('receiver');
    expect(d.statusCounts.completed).toBe(3);
    expect(d.total).toBe(3);
    const stranger = await makeUser('receiver');
    expect((await me(stranger)).body.data.total).toBe(0);
  });
});

describe('GET /api/listings/:id/events', () => {
  const createVia = (u) =>
    request(app)
      .post('/api/listings')
      .set(bearer(u.token))
      .send({
        title: 'Veg biryani',
        category: 'prepared_meal',
        dietary: 'vegetarian',
        quantity: { amount: 20, unit: 'servings' },
        pickupAddress: 'Pune',
        expiresAt: new Date(Date.now() + 4 * HOUR).toISOString(),
      });
  const events = (u, id) => request(app).get(`/api/listings/${id}/events`).set(bearer(u.token));

  async function journey() {
    const id = (await createVia(donor)).body.data.listing._id;
    await request(app).post(`/api/listings/${id}/claim`).set(bearer(receiver.token));
    const code = (await request(app).get(`/api/listings/${id}/pickup-code`).set(bearer(receiver.token))).body.data.code;
    const wrong = String((Number(code) + 1) % 1000000).padStart(6, '0');
    await request(app).post(`/api/listings/${id}/verify`).set(bearer(donor.token)).send({ code: wrong });
    await request(app).post(`/api/listings/${id}/verify`).set(bearer(donor.token)).send({ code });
    return { id, code };
  }

  test('the donor sees the full ordered history, with no code in it', async () => {
    const { id, code } = await journey();
    const res = await events(donor, id);
    expect(res.status).toBe(200);
    expect(res.body.data.events.map((e) => e.type)).toEqual([
      'listing_created',
      'listing_claimed',
      'verification_failed',
      'listing_completed',
    ]);
    expect(res.body.data.events[2].attemptNumber).toBe(1);
    expect(JSON.stringify(res.body)).not.toContain(code);
  });

  test('the receiver sees only events they took part in', async () => {
    const { id } = await journey();
    const res = await events(receiver, id);
    expect(res.status).toBe(200);
    const types = res.body.data.events.map((e) => e.type);
    expect(types).toEqual(['listing_claimed', 'verification_failed', 'listing_completed']);
    expect(types).not.toContain('listing_created');
  });

  test('an uninvolved user gets 404, and no login gets 401', async () => {
    const { id } = await journey();
    const stranger = await makeUser('receiver');
    expect((await events(stranger, id)).status).toBe(404);
    expect((await request(app).get(`/api/listings/${id}/events`)).status).toBe(401);
  });

  test('malformed id gives 400', async () => {
    expect((await events(donor, 'nope')).status).toBe(400);
  });
});