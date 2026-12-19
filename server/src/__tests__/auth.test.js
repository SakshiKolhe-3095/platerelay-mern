'use strict';

// testDb must be required first: it loads .env before config/env.js parses it.
const { connectTestDb, clearCollections, disconnectTestDb } = require('../testUtils/testDb');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../app');
const env = require('../config/env');
const User = require('../models/User');
const requireRole = require('../middleware/requireRole');

jest.setTimeout(30000);

const payload = (o = {}) => ({
  name: 'Asha Patil',
  email: 'asha@example.com',
  password: 'Passw0rd!x',
  role: 'donor',
  orgName: 'Green Kitchen',
  phone: '9876543210',
  address: 'Akurdi, Pune',
  ...o,
});

const register = (o) => request(app).post('/api/auth/register').send(payload(o));
const login = (body) => request(app).post('/api/auth/login').send(body);

beforeAll(async () => {
  await connectTestDb();
  await User.init();
});
afterAll(async () => {
  await clearCollections(User);
  await disconnectTestDb();
});
beforeEach(async () => {
  await clearCollections(User);
});

describe('POST /api/auth/register', () => {
  test('creates a donor, returns a token, never returns the hash', async () => {
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.data.token).toBe('string');
    expect(res.body.data.user.role).toBe('donor');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('Passw0rd!x');

    const stored = await User.findOne({ email: 'asha@example.com' }).select('+passwordHash');
    expect(stored.passwordHash).not.toBe('Passw0rd!x');
    expect(stored.passwordHash.startsWith('$2')).toBe(true);
  });

  test('normalises email to lowercase', async () => {
    const res = await register({ email: 'Asha@Example.COM' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('asha@example.com');
    expect((await login({ email: 'asha@example.com', password: 'Passw0rd!x' })).status).toBe(200);
  });

  test('rejects a duplicate email with 409', async () => {
    await register();
    const res = await register();
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  test('rejects a short password', async () => {
    const res = await register({ password: 'a1' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.some((d) => d.field === 'password')).toBe(true);
  });

  test('rejects a password without a digit', async () => {
    const res = await register({ password: 'onlyletters' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.some((d) => d.field === 'password')).toBe(true);
  });

  test('rejects the admin role', async () => {
    const res = await register({ role: 'admin' });
    expect(res.status).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });

  test('rejects unknown fields (mass assignment)', async () => {
    const res = await register({ isActive: false });
    expect(res.status).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });

  test('rejects an invalid phone number', async () => {
    const res = await register({ phone: '123' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.some((d) => d.field === 'phone')).toBe(true);
  });
});

describe('POST /api/auth/login', () => {
  test('logs in with correct credentials', async () => {
    await register();
    const res = await login({ email: 'asha@example.com', password: 'Passw0rd!x' });
    expect(res.status).toBe(200);
    expect(typeof res.body.data.token).toBe('string');
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  test('wrong password and unknown email give the same 401 message', async () => {
    await register();
    const wrongPw = await login({ email: 'asha@example.com', password: 'Wrong1234' });
    const unknown = await login({ email: 'nobody@example.com', password: 'Passw0rd!x' });
    expect(wrongPw.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrongPw.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.body.error.message).toBe(wrongPw.body.error.message);
  });

  test('a deactivated account cannot log in', async () => {
    await register();
    await User.updateOne({ email: 'asha@example.com' }, { isActive: false });
    const res = await login({ email: 'asha@example.com', password: 'Passw0rd!x' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/auth/me', () => {
  const me = (token) => {
    const req = request(app).get('/api/auth/me');
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  test('rejects a request without a token', async () => {
    const res = await me();
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
  });

  test('returns the current user for a valid token', async () => {
    const { body } = await register();
    const res = await me(body.data.token);
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('asha@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  test('rejects a tampered token', async () => {
    const { body } = await register();
    const parts = body.data.token.split('.');
    parts[2] = (parts[2][0] === 'A' ? 'B' : 'A') + parts[2].slice(1);
    const res = await me(parts.join('.'));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  test('rejects an expired token', async () => {
    const { body } = await register();
    const expired = jwt.sign({ sub: body.data.user._id, role: 'donor' }, env.jwt_secret, {
      algorithm: 'HS256',
      expiresIn: -10,
    });
    const res = await me(expired);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });

  test('rejects a token signed with another secret', async () => {
    const { body } = await register();
    const forged = jwt.sign({ sub: body.data.user._id, role: 'donor' }, 'x'.repeat(40), {
      algorithm: 'HS256',
    });
    const res = await me(forged);
    expect(res.status).toBe(401);
  });

  test('rejects a valid token whose user no longer exists', async () => {
    const ghost = jwt.sign({ sub: String(new mongoose.Types.ObjectId()), role: 'donor' }, env.jwt_secret, {
      algorithm: 'HS256',
    });
    const res = await me(ghost);
    expect(res.status).toBe(401);
  });
});

describe('requireRole', () => {
  test('blocks other roles with 403 and allows the right role', () => {
    const blocked = jest.fn();
    requireRole('donor')({ user: { role: 'receiver' } }, {}, blocked);
    expect(blocked.mock.calls[0][0]).toMatchObject({ status: 403, code: 'FORBIDDEN' });

    const allowed = jest.fn();
    requireRole('donor')({ user: { role: 'donor' } }, {}, allowed);
    expect(allowed).toHaveBeenCalledWith();
  });
});

describe('platform behaviour', () => {
  test('malformed JSON returns 400 in the standard error format', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  test('unknown routes return a standard 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test('health works at /health and /api/health', async () => {
    expect((await request(app).get('/health')).status).toBe(200);
    expect((await request(app).get('/api/health')).status).toBe(200);
  });
});