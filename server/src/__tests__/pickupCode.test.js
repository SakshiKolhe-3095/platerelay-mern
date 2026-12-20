'use strict';

const { computePickupCode, codesMatch } = require('../utils/pickupCode');

const SECRET = 'a'.repeat(40);
const ID = '64b7f0f0f0f0f0f0f0f0f0f0';
const T = new Date('2026-12-20T10:00:00.000Z');

describe('computePickupCode', () => {
  test('returns exactly six digits and is deterministic', () => {
    const a = computePickupCode(ID, T, SECRET);
    expect(a).toMatch(/^[0-9]{6}$/);
    expect(computePickupCode(ID, T, SECRET)).toBe(a);
  });

  test('a new claimedAt gives a new code (re-claim invalidates the old one)', () => {
    const codes = new Set();
    for (let i = 0; i < 20; i += 1) codes.add(computePickupCode(ID, new Date(T.getTime() + i), SECRET));
    expect(codes.size).toBeGreaterThan(15);
  });

  test('depends on the listing id and on the secret', () => {
    const base = computePickupCode(ID, T, SECRET);
    const codesById = new Set([base]);
    const codesBySecret = new Set([base]);
    for (let i = 0; i < 10; i += 1) {
      codesById.add(computePickupCode(`64b7f0f0f0f0f0f0f0f0f0f${i}`, T, SECRET));
      codesBySecret.add(computePickupCode(ID, T, `${i}`.repeat(40)));
    }
    expect(codesById.size).toBeGreaterThan(5);
    expect(codesBySecret.size).toBeGreaterThan(5);
  });

  test('keeps leading zeros', () => {
    let found = null;
    for (let i = 0; i < 5000 && !found; i += 1) {
      const code = computePickupCode(ID, new Date(i), SECRET);
      if (code.startsWith('0')) found = code;
    }
    expect(found).not.toBeNull();
    expect(found).toHaveLength(6);
  });
});

describe('codesMatch', () => {
  test('matches equal codes only', () => {
    expect(codesMatch('123456', '123456')).toBe(true);
    expect(codesMatch('123456', '123457')).toBe(false);
  });

  test('handles different lengths without throwing', () => {
    expect(codesMatch('12345', '123456')).toBe(false);
    expect(codesMatch('', '123456')).toBe(false);
  });
});