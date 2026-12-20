'use strict';

// Demo data. Run from the repo root:  npm --prefix server run seed
// Writes to the database named in MONGODB_URI. Safe to re-run: it replaces only demo users
// (emails ending @demo.platerelay.test) and their listings and events.
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const env = require('../src/config/env');
const User = require('../src/models/User');
const Listing = require('../src/models/Listing');
const AuditEvent = require('../src/models/AuditEvent');
const { computePickupCode } = require('../src/utils/pickupCode');

const HOUR = 60 * 60 * 1000;
const DEMO_PASSWORD = 'Demo@12345';
const DOMAIN = '@demo.platerelay.test';
// Every regex special character in the domain is escaped, so only demo emails match.
const DOMAIN_RE = new RegExp(`${DOMAIN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
const h = (hours) => new Date(Date.now() + hours * HOUR);

async function main() {
  if (env.node_env === 'production') throw new Error('Refusing to seed with NODE_ENV=production');

  await mongoose.connect(env.mongo_uri);
  console.log(`Seeding database: ${mongoose.connection.name}`);

  // Remove old demo data. Driver-level delete bypasses the append-only hooks on purpose.
  const old = await User.find({ email: DOMAIN_RE }).select('_id');
  const oldIds = old.map((u) => u._id);
  const oldListings = await Listing.find({ donor: { $in: oldIds } }).select('_id');
  await AuditEvent.collection.deleteMany({ listing: { $in: oldListings.map((l) => l._id) } });
  await Listing.deleteMany({ donor: { $in: oldIds } });
  await User.deleteMany({ _id: { $in: oldIds } });

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const mk = (name, tag, role, orgName, phone, address) =>
    User.create({ name, email: `${tag}${DOMAIN}`, passwordHash, role, orgName, phone, address });

  const donor1 = await mk('Asha Patil', 'donor1', 'donor', 'Green Kitchen', '9000000001', 'Akurdi, Pune');
  const donor2 = await mk('Rohan Shah', 'donor2', 'donor', 'Sunrise Bakery', '9000000002', 'Pimpri, Pune');
  const recv1 = await mk('Meera Kulkarni', 'receiver1', 'receiver', 'Hope Shelter', '9000000011', 'Nigdi, Pune');
  const recv2 = await mk('Imran Sheikh', 'receiver2', 'receiver', 'Community Kitchen', '9000000012', 'Chinchwad, Pune');

  const base = (donor, o) => ({
    donor: donor._id,
    description: '',
    pickupAddress: donor.address,
    ...o,
  });
  const qty = (amount, unit) => ({ amount, unit });
  const pt = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat] });

  const specs = [
    // Available now. First one is the Urgent demo (expires 1.5h after seeding).
    base(donor1, { title: 'Veg biryani, wedding leftovers', category: 'prepared_meal', dietary: 'vegetarian', quantity: qty(60, 'servings'), expiresAt: h(1.5), location: pt(73.7716, 18.6486) }),
    base(donor2, { title: 'Fresh bread loaves', category: 'bakery', dietary: 'vegan', quantity: qty(25, 'items'), expiresAt: h(72), location: pt(73.8007, 18.6279) }),
    base(donor1, { title: 'Paneer curry and rotis', category: 'prepared_meal', dietary: 'vegetarian', quantity: qty(40, 'servings'), expiresAt: h(96) }),
    base(donor2, { title: 'Assorted pastries', category: 'bakery', dietary: 'vegetarian', quantity: qty(30, 'items'), expiresAt: h(120) }),
    base(donor1, { title: 'Seasonal vegetables crate', category: 'produce', dietary: 'vegan', quantity: qty(18, 'kg'), expiresAt: h(100) }),
    base(donor2, { title: 'Packaged biscuits', category: 'packaged', dietary: 'vegetarian', quantity: qty(50, 'items'), expiresAt: h(140) }),
    base(donor1, { title: 'Milk packets', category: 'dairy', dietary: 'vegetarian', quantity: qty(40, 'items'), expiresAt: h(80) }),
    base(donor2, { title: 'Chicken fried rice', category: 'prepared_meal', dietary: 'non_vegetarian', quantity: qty(25, 'servings'), expiresAt: h(110) }),
  ];
  const available = await Listing.insertMany(specs);

  // One claimed listing so the claim flow can be shown.
  const claimedAt = new Date(Date.now() - 0.5 * HOUR);
  const claimed = await Listing.create(
    base(donor1, {
      title: 'Dal khichdi',
      category: 'prepared_meal',
      dietary: 'vegetarian',
      quantity: qty(35, 'servings'),
      expiresAt: h(3.5),
      status: 'claimed',
      claimedBy: recv1._id,
      claimedAt,
    })
  );

  // Completed, cancelled and expired history (feeds the impact dashboard).
  const done = [
    [donor1, recv1, 'Lunch boxes', 'prepared_meal', 'vegetarian', 80, 'servings'],
    [donor2, recv2, 'Whole wheat bread', 'bakery', 'vegan', 20, 'items'],
    [donor1, recv2, 'Rice and dal', 'prepared_meal', 'vegetarian', 120, 'servings'],
    [donor2, recv1, 'Vegetable surplus', 'produce', 'vegan', 45, 'kg'],
    [donor1, recv1, 'Fruit basket', 'produce', 'vegan', 12, 'kg'],
  ];
  const completed = [];
  for (let i = 0; i < done.length; i += 1) {
    const [donor, receiver, title, category, dietary, amount, unit] = done[i];
    const t0 = new Date(Date.now() - (30 + i * 20) * HOUR);
    const listing = await Listing.create(
      base(donor, {
        title,
        category,
        dietary,
        quantity: qty(amount, unit),
        expiresAt: new Date(t0.getTime() + 6 * HOUR),
        status: 'completed',
        claimedBy: receiver._id,
        claimedAt: new Date(t0.getTime() + 1 * HOUR),
        completedAt: new Date(t0.getTime() + 2 * HOUR),
      })
    );
    completed.push({ listing, donor, receiver, t0 });
  }
  const cancelled = await Listing.create(
    base(donor2, { title: 'Sandwich platter', category: 'prepared_meal', dietary: 'vegetarian', quantity: qty(15, 'servings'), expiresAt: h(6), status: 'cancelled', cancelledAt: new Date() })
  );
  await Listing.create(
    base(donor1, { title: 'Yesterday fruit salad', category: 'produce', dietary: 'vegan', quantity: qty(8, 'kg'), expiresAt: h(-2) })
  );

  // Audit trail for the seeded history.
  const ev = [];
  const E = (listing, actor, type, from, to, at, claimant = null) =>
    ev.push({
      listing: listing._id,
      actor: actor ? actor._id : null,
      claimant: claimant ? claimant._id : null,
      type,
      fromStatus: from,
      toStatus: to,
      createdAt: at,
    });

  available.forEach((l, i) => E(l, i % 2 === 0 ? donor1 : donor2, 'listing_created', null, 'available', new Date()));
  E(claimed, donor1, 'listing_created', null, 'available', new Date(claimedAt.getTime() - HOUR));
  E(claimed, recv1, 'listing_claimed', 'available', 'claimed', claimedAt, recv1);
  completed.forEach(({ listing, donor, receiver, t0 }) => {
    E(listing, donor, 'listing_created', null, 'available', t0);
    E(listing, receiver, 'listing_claimed', 'available', 'claimed', new Date(t0.getTime() + HOUR), receiver);
    E(listing, donor, 'listing_completed', 'claimed', 'completed', new Date(t0.getTime() + 2 * HOUR), receiver);
  });
  E(cancelled, donor2, 'listing_created', null, 'available', new Date(Date.now() - HOUR));
  E(cancelled, donor2, 'listing_cancelled', 'available', 'cancelled', new Date());
  await AuditEvent.insertMany(ev);

  console.log('\nDemo accounts (password for all: %s)', DEMO_PASSWORD);
  console.log('  donor1%s     donor2%s', DOMAIN, DOMAIN);
  console.log('  receiver1%s  receiver2%s', DOMAIN, DOMAIN);
  console.log(
    `\nClaimed demo listing "${claimed.title}" (receiver1). Pickup code for donor1 to verify: ${computePickupCode(claimed._id, claimed.claimedAt)}`
  );
  console.log('\nNote: seeded expiry times are relative to now. Re-run this script before a demo.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());