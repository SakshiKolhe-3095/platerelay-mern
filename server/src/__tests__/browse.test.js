'use strict';

const { connectTestDb, clearCollections, disconnectTestDb } = require('../testUtils/testDb');
const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const Listing = require('../models/Listing');

jest.setTimeout(30000);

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

// Created directly in the database so expiry and status can be set precisely.
const make = (donorId, o = {}) =>
  Listing.create({
    donor: donorId,
    title: 'Veg biryani',
    category: 'prepared_meal',
    dietary: 'vegetarian',
    quantity: { amount: 10, unit: 'servings' },
    pickupAddress: 'Akurdi, Pune',
    expiresAt: new Date(Date.now() + 5 * HOUR),
    ...o,
  });

const browse = (u, qs = '') => request(app).get(`/api/listings${qs}`).set(bearer(u.token));
const titles = (res) => res.body.data.items.map((i) => i.title);

let donor;
let receiver;

beforeAll(async () => {
  await connectTestDb();
  await Promise.all([User.init(), Listing.init()]);
});
afterAll(async () => {
  await clearCollections(User, Listing);
  await disconnectTestDb();
});
beforeEach(async () => {
  await clearCollections(User, Listing);
  donor = await makeUser('donor');
  receiver = await makeUser('receiver');
});

describe('GET /api/listings (browse)', () => {
  test('returns only unexpired available listings, soonest expiry first', async () => {
    await make(donor.id, { title: 'Later', expiresAt: new Date(Date.now() + 10 * HOUR) });
    await make(donor.id, { title: 'Soon', expiresAt: new Date(Date.now() + 1 * HOUR) });
    await make(donor.id, { title: 'Expired', expiresAt: new Date(Date.now() - HOUR) });
    const res = await browse(receiver);
    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['Soon', 'Later']);
    expect(res.body.data.total).toBe(2);
  });

  test('excludes claimed and cancelled listings', async () => {
    await make(donor.id, { title: 'Open' });
    await make(donor.id, { title: 'Claimed', status: 'claimed', claimedBy: receiver.id, claimedAt: new Date() });
    await make(donor.id, { title: 'Cancelled', status: 'cancelled' });
    expect(titles(await browse(receiver))).toEqual(['Open']);
  });

  test('searches the title case-insensitively', async () => {
    await make(donor.id, { title: 'Chicken Biryani' });
    await make(donor.id, { title: 'Fresh bread' });
    expect(titles(await browse(receiver, '?q=BIRYANI'))).toEqual(['Chicken Biryani']);
  });

  test('treats regex characters in the search literally', async () => {
    await make(donor.id, { title: 'Fresh bread' });
    const res = await browse(receiver, `?q=${encodeURIComponent('.*')}`);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toEqual([]);
  });

  test('filters by category', async () => {
    await make(donor.id, { title: 'Loaves', category: 'bakery' });
    await make(donor.id, { title: 'Curry', category: 'prepared_meal' });
    expect(titles(await browse(receiver, '?category=bakery'))).toEqual(['Loaves']);
  });

  test('filters by dietary type', async () => {
    await make(donor.id, { title: 'Vegan wrap', dietary: 'vegan' });
    await make(donor.id, { title: 'Egg curry', dietary: 'non_vegetarian' });
    expect(titles(await browse(receiver, '?dietary=vegan'))).toEqual(['Vegan wrap']);
  });

  test('urgent filter returns listings expiring within 2 hours and flags them', async () => {
    await make(donor.id, { title: 'Urgent one', expiresAt: new Date(Date.now() + 1 * HOUR) });
    await make(donor.id, { title: 'Relaxed one', expiresAt: new Date(Date.now() + 6 * HOUR) });
    const res = await browse(receiver, '?urgent=true');
    expect(titles(res)).toEqual(['Urgent one']);
    expect(res.body.data.items[0].isUrgent).toBe(true);
    const all = await browse(receiver);
    expect(all.body.data.items.find((i) => i.title === 'Relaxed one').isUrgent).toBe(false);
  });

  
  test('paginates with a stable order and a correct total', async () => {
    await make(donor.id, { title: 'Apple', expiresAt: new Date(Date.now() + 1 * HOUR) });
    await make(donor.id, { title: 'Bread', expiresAt: new Date(Date.now() + 2 * HOUR) });
    await make(donor.id, { title: 'Curry', expiresAt: new Date(Date.now() + 3 * HOUR) });

    const p1 = await browse(receiver, '?limit=2&page=1');
    const p2 = await browse(receiver, '?limit=2&page=2');

    expect(titles(p1)).toEqual(['Apple', 'Bread']);
    expect(titles(p2)).toEqual(['Curry']);
    expect(p2.body.data.total).toBe(3);
  });


  test('sorts by newest when asked', async () => {
    await make(donor.id, { title: 'Older', expiresAt: new Date(Date.now() + 1 * HOUR) });
    await new Promise((r) => setTimeout(r, 20));
    await make(donor.id, { title: 'Newer', expiresAt: new Date(Date.now() + 9 * HOUR) });
    expect(titles(await browse(receiver, '?sort=newest'))).toEqual(['Newer', 'Older']);
  });

  test('does not expose private fields', async () => {
    await make(donor.id);
    const item = (await browse(receiver)).body.data.items[0];
    expect(item.donor.orgName).toBeDefined();
    expect(item.donor.phone).toBeUndefined();
    expect(item.verificationAttempts).toBeUndefined();
    expect(item.claimedBy).toBeUndefined();
  });

  test('requires authentication', async () => {
    expect((await request(app).get('/api/listings')).status).toBe(401);
  });

  test('rejects an invalid category', async () => {
    expect((await browse(receiver, '?category=pizza')).status).toBe(400);
  });

  test('rejects unknown query parameters', async () => {
    expect((await browse(receiver, '?foo=bar')).status).toBe(400);
  });

  test('rejects a limit above 50', async () => {
    expect((await browse(receiver, '?limit=500')).status).toBe(400);
  });
});