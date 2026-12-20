'use strict';

const { connectTestDb, clearCollections, disconnectTestDb } = require('../testUtils/testDb');
const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const Listing = require('../models/Listing');
const AuditEvent = require('../models/AuditEvent');
const { MAX_VERIFICATION_ATTEMPTS } = require('../utils/constants');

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
    pickupAddress: 'Akurdi, Pune',
    expiresAt: new Date(Date.now() + 5 * HOUR),
    ...o,
  });

const claim = (u, id) => request(app).post(`/api/listings/${id}/claim`).set(bearer(u.token));
const release = (u, id) => request(app).post(`/api/listings/${id}/release`).set(bearer(u.token));
const codeFor = (u, id) => request(app).get(`/api/listings/${id}/pickup-code`).set(bearer(u.token));
const verify = (u, id, code) =>
  request(app).post(`/api/listings/${id}/verify`).set(bearer(u.token)).send({ code });
const browse = (u) => request(app).get('/api/listings').set(bearer(u.token));
const mine = (u) => request(app).get('/api/listings/mine').set(bearer(u.token));

const wrong = (code) => String((Number(code) + 1) % 1000000).padStart(6, '0');

let donor;
let receiver;
let other;

// A claimed listing plus the real code, ready for verification tests.
async function claimed() {
  const listing = await make(donor.id);
  const id = String(listing._id);
  await claim(receiver, id);
  const code = (await codeFor(receiver, id)).body.data.code;
  return { id, code };
}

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
  other = await makeUser('receiver');
});

describe('POST /api/listings/:id/claim', () => {
  test('a receiver claims an available listing and an event is written', async () => {
    const l = await make(donor.id);
    const res = await claim(receiver, l._id);
    expect(res.status).toBe(200);
    expect(res.body.data.listing.status).toBe('claimed');
    expect(res.body.data.listing.claimedBy).toBe(receiver.id);
    expect(res.body.data.listing.verificationAttempts).toBe(0);
    const ev = await AuditEvent.find({ listing: l._id, type: 'listing_claimed' });
    expect(ev).toHaveLength(1);
    expect(String(ev[0].actor)).toBe(receiver.id);
    expect(String(ev[0].claimant)).toBe(receiver.id);
  });

  test('a donor cannot claim (403)', async () => {
    const l = await make(donor.id);
    expect((await claim(donor, l._id)).status).toBe(403);
  });

  test('requires authentication (401)', async () => {
    const l = await make(donor.id);
    expect((await request(app).post(`/api/listings/${l._id}/claim`)).status).toBe(401);
  });

  test('a second receiver gets 409 ALREADY_CLAIMED', async () => {
    const l = await make(donor.id);
    await claim(receiver, l._id);
    const res = await claim(other, l._id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_CLAIMED');
    expect(String((await Listing.findById(l._id)).claimedBy)).toBe(receiver.id);
  });

  test('an expired listing cannot be claimed and stays unchanged', async () => {
    const l = await make(donor.id, { expiresAt: new Date(Date.now() - HOUR) });
    const res = await claim(receiver, l._id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LISTING_EXPIRED');
    const after = await Listing.findById(l._id);
    expect(after.status).toBe('available');
    expect(after.claimedBy).toBeNull();
  });

  test('a cancelled listing cannot be claimed', async () => {
    const l = await make(donor.id, { status: 'cancelled' });
    const res = await claim(receiver, l._id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LISTING_NOT_AVAILABLE');
  });

  test('unknown id gives 404 and malformed id gives 400', async () => {
    expect((await claim(receiver, '64b7f0f0f0f0f0f0f0f0f0f0')).status).toBe(404);
    expect((await claim(receiver, 'not-an-id')).status).toBe(400);
  });

  test('six receivers race for one listing: exactly one wins', async () => {
    const racers = await Promise.all(Array.from({ length: 6 }, () => makeUser('receiver')));
    const l = await make(donor.id);
    const results = await Promise.all(racers.map((r) => claim(r, l._id)));

    const wins = results.filter((r) => r.status === 200);
    const losses = results.filter((r) => r.status === 409);
    expect(wins).toHaveLength(1);
    expect(losses).toHaveLength(5);
    losses.forEach((r) => expect(r.body.error.code).toBe('ALREADY_CLAIMED'));

    const stored = await Listing.findById(l._id);
    expect(stored.status).toBe('claimed');
    expect(String(stored.claimedBy)).toBe(wins[0].body.data.listing.claimedBy);
    expect(await AuditEvent.countDocuments({ listing: l._id, type: 'listing_claimed' })).toBe(1);
  });

  test('a claimed listing leaves the browse list', async () => {
    const l = await make(donor.id);
    expect((await browse(other)).body.data.total).toBe(1);
    await claim(receiver, l._id);
    expect((await browse(other)).body.data.total).toBe(0);
  });

  test('the claim appears in the receiver dashboard with donor contact details', async () => {
    const l = await make(donor.id);
    await claim(receiver, l._id);
    const res = await mine(receiver);
    expect(res.body.data.total).toBe(1);
    expect(res.body.data.items[0].donor.phone).toBeDefined();
  });
});

describe('POST /api/listings/:id/release', () => {
  test('the claimant releases: listing is available again, attempts reset', async () => {
    const { id, code } = await claimed();
    await verify(donor, id, wrong(code));
    expect((await Listing.findById(id)).verificationAttempts).toBe(1);

    const res = await release(receiver, id);
    expect(res.status).toBe(200);
    expect(res.body.data.listing.status).toBe('available');
    expect(res.body.data.listing.claimedBy).toBeNull();
    expect(res.body.data.listing.verificationAttempts).toBe(0);
    expect(await AuditEvent.countDocuments({ listing: id, type: 'claim_released' })).toBe(1);
    expect((await browse(other)).body.data.total).toBe(1);
  });

  test('another receiver cannot release (403)', async () => {
    const { id } = await claimed();
    expect((await release(other, id)).status).toBe(403);
    expect((await Listing.findById(id)).status).toBe('claimed');
  });

  test('releasing an unclaimed listing returns 409', async () => {
    const l = await make(donor.id);
    const res = await release(receiver, l._id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_CLAIMED');
  });

  test('re-claiming gives a new code: the old one no longer works and the old claimant is locked out', async () => {
    const { id, code: oldCode } = await claimed();
    await release(receiver, id);
    expect((await claim(other, id)).status).toBe(200);

    expect((await codeFor(receiver, id)).status).toBe(403);
    const newCode = (await codeFor(other, id)).body.data.code;
    expect(newCode).not.toBe(oldCode);

    const res = await verify(donor, id, oldCode);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_CODE');
  });

  test('releasing a locked claim resets the lockout for the next claim', async () => {
    const { id, code } = await claimed();
    for (let i = 0; i < MAX_VERIFICATION_ATTEMPTS; i += 1) await verify(donor, id, wrong(code));
    expect((await verify(donor, id, code)).status).toBe(423);

    await release(receiver, id);
    await claim(receiver, id);
    const fresh = (await codeFor(receiver, id)).body.data.code;
    expect((await verify(donor, id, fresh)).status).toBe(200);
  });
});

describe('GET /api/listings/:id/pickup-code', () => {
  test('the claimant gets a stable six-digit code that is not cached', async () => {
    const { id } = await claimed();
    const a = await codeFor(receiver, id);
    const b = await codeFor(receiver, id);
    expect(a.status).toBe(200);
    expect(a.body.data.code).toMatch(/^[0-9]{6}$/);
    expect(b.body.data.code).toBe(a.body.data.code);
    expect(a.headers['cache-control']).toMatch(/no-store/);
  });

  test('another receiver cannot read it (403)', async () => {
    const { id } = await claimed();
    expect((await codeFor(other, id)).status).toBe(403);
  });

  test('a donor cannot read it (403)', async () => {
    const { id } = await claimed();
    expect((await codeFor(donor, id)).status).toBe(403);
  });

  test('no code is stored in the database', async () => {
    const { id } = await claimed();
    const raw = await Listing.collection.findOne({ _id: new (require('mongoose').Types.ObjectId)(id) });
    expect(Object.keys(raw).filter((k) => /code/i.test(k))).toEqual([]);
  });

  test('an expired claim gives 409', async () => {
    const { id } = await claimed();
    await Listing.updateOne({ _id: id }, { expiresAt: new Date(Date.now() - HOUR) });
    const res = await codeFor(receiver, id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LISTING_EXPIRED');
  });
});

describe('POST /api/listings/:id/verify', () => {
  test('the donor verifies the right code: completed, event written', async () => {
    const { id, code } = await claimed();
    const res = await verify(donor, id, code);
    expect(res.status).toBe(200);
    expect(res.body.data.listing.status).toBe('completed');
    expect(res.body.data.listing.completedAt).toBeTruthy();
    const ev = await AuditEvent.findOne({ listing: id, type: 'listing_completed' });
    expect(String(ev.actor)).toBe(donor.id);
    expect(String(ev.claimant)).toBe(receiver.id);
  });

  test('a wrong code increments attempts, logs only the attempt number', async () => {
    const { id, code } = await claimed();
    const res = await verify(donor, id, wrong(code));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_CODE');
    expect(res.body.error.details.attemptsRemaining).toBe(MAX_VERIFICATION_ATTEMPTS - 1);

    const stored = await Listing.findById(id);
    expect(stored.status).toBe('claimed');
    expect(stored.verificationAttempts).toBe(1);

    const ev = await AuditEvent.findOne({ listing: id, type: 'verification_failed' });
    expect(ev.meta.attemptNumber).toBe(1);
    expect(ev.meta.note).toBeUndefined();
    expect(ev.toObject()).not.toHaveProperty('code');
  });

  test('five wrong attempts lock the claim, and then even the right code is refused', async () => {
    const { id, code } = await claimed();
    for (let i = 1; i <= MAX_VERIFICATION_ATTEMPTS; i += 1) {
      const r = await verify(donor, id, wrong(code));
      expect(r.status).toBe(400);
      expect(r.body.error.details.attemptsRemaining).toBe(MAX_VERIFICATION_ATTEMPTS - i);
    }
    expect((await verify(donor, id, wrong(code))).status).toBe(423);

    const rightButLocked = await verify(donor, id, code);
    expect(rightButLocked.status).toBe(423);
    expect(rightButLocked.body.error.code).toBe('VERIFICATION_LOCKED');

    const stored = await Listing.findById(id);
    expect(stored.status).toBe('claimed');
    expect(stored.verificationAttempts).toBe(MAX_VERIFICATION_ATTEMPTS);
  });

  test('ten simultaneous wrong attempts cannot exceed the limit', async () => {
    const { id, code } = await claimed();
    const results = await Promise.all(Array.from({ length: 10 }, () => verify(donor, id, wrong(code))));
    expect(results.filter((r) => r.status === 400)).toHaveLength(MAX_VERIFICATION_ATTEMPTS);
    expect(results.filter((r) => r.status === 423)).toHaveLength(10 - MAX_VERIFICATION_ATTEMPTS);
    expect((await Listing.findById(id)).verificationAttempts).toBe(MAX_VERIFICATION_ATTEMPTS);
    expect(await AuditEvent.countDocuments({ listing: id, type: 'verification_failed' })).toBe(
      MAX_VERIFICATION_ATTEMPTS
    );
  });

  test("another donor cannot verify someone else's listing (403)", async () => {
    const { id, code } = await claimed();
    const stranger = await makeUser('donor');
    expect((await verify(stranger, id, code)).status).toBe(403);
    expect((await Listing.findById(id)).status).toBe('claimed');
  });

  test('a receiver cannot verify, not even their own claim (403)', async () => {
    const { id, code } = await claimed();
    expect((await verify(receiver, id, code)).status).toBe(403);
    expect((await Listing.findById(id)).status).toBe('claimed');
  });

  test('an unclaimed listing returns 409 NOT_CLAIMED', async () => {
    const l = await make(donor.id);
    const res = await verify(donor, l._id, '123456');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_CLAIMED');
  });

  test('an already completed donation cannot be completed again', async () => {
    const { id, code } = await claimed();
    await verify(donor, id, code);
    const res = await verify(donor, id, code);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_COMPLETED');
  });

  test('two simultaneous correct submissions complete it exactly once', async () => {
    const { id, code } = await claimed();
    const results = await Promise.all([verify(donor, id, code), verify(donor, id, code)]);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    const loser = results.find((r) => r.status !== 200);
    expect(loser.status).toBe(409);
    expect(['ALREADY_COMPLETED', 'CLAIM_CHANGED']).toContain(loser.body.error.code);
    expect(await AuditEvent.countDocuments({ listing: id, type: 'listing_completed' })).toBe(1);
  });

  test('rejects malformed codes with 400', async () => {
    const { id } = await claimed();
    expect((await verify(donor, id, '12345')).status).toBe(400);
    expect((await verify(donor, id, 'abcdef')).status).toBe(400);
    expect((await verify(donor, id, 123456)).status).toBe(400);
    expect((await Listing.findById(id)).verificationAttempts).toBe(0);
  });

  test('cannot verify after the listing has expired', async () => {
    const { id, code } = await claimed();
    await Listing.updateOne({ _id: id }, { expiresAt: new Date(Date.now() - HOUR) });
    const res = await verify(donor, id, code);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LISTING_EXPIRED');
    expect((await Listing.findById(id)).status).toBe('claimed');
  });
});