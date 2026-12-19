'use strict';

const { z } = require('zod');
const { ROLES } = require('../utils/constants');

// bcrypt only uses the first 72 bytes, so cap the length.
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number')
  .refine((v) => Buffer.byteLength(v, 'utf8') <= 72, 'Password is too long');

// strict() rejects unknown keys, which blocks mass assignment (for example isActive).
const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    email: z.string().trim().toLowerCase().email(),
    password,
    role: z.enum([ROLES.DONOR, ROLES.RECEIVER]),
    orgName: z.string().trim().min(2).max(80),
    phone: z.string().trim().regex(/^[0-9]{10}$/, 'Phone must be 10 digits'),
    address: z.string().trim().min(1).max(200),
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(1).max(128),
  })
  .strict();

module.exports = { registerSchema, loginSchema };