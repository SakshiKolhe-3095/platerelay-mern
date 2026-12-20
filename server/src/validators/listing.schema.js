'use strict';

const { z } = require('zod');
const {
  FOOD_CATEGORIES,
  DIETARY_TYPES,
  QUANTITY_UNITS,
  LISTING_STATUS,
} = require('../utils/constants');

const HOUR = 60 * 60 * 1000;

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

const expiresAt = z.coerce
  .date()
  .refine((d) => d.getTime() > Date.now(), 'Expiry must be in the future')
  .refine((d) => d.getTime() <= Date.now() + 48 * HOUR, 'Expiry must be within 48 hours');

const location = z
  .object({
    type: z.literal('Point'),
    coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  })
  .strict();

// No .default() here: these fields are reused (as partial) for updates.
const fields = {
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().max(500).optional(),
  category: z.enum([...FOOD_CATEGORIES]),
  dietary: z.enum([...DIETARY_TYPES]),
  quantity: z
    .object({
      amount: z.number().positive().max(10000),
      unit: z.enum([...QUANTITY_UNITS]),
    })
    .strict(),
  pickupAddress: z.string().trim().min(1).max(200),
  expiresAt,
  location: location.optional(),
};

// strict() rejects unknown keys, so status, donor, claimedBy etc. can never be set by clients.
const createListingSchema = z.object(fields).strict();

const updateListingSchema = z
  .object(fields)
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, 'Provide at least one field to update');

const idParamSchema = z.object({ id: objectId }).strict();

const mineQuerySchema = z
  .object({
    status: z.enum(Object.values(LISTING_STATUS)).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

const browseQuerySchema = z
  .object({
    q: z.string().trim().max(80).optional(),
    category: z.enum([...FOOD_CATEGORIES]).optional(),
    dietary: z.enum([...DIETARY_TYPES]).optional(),
    urgent: z.enum(['true', 'false']).optional(),
    sort: z.enum(['expiring', 'newest']).default('expiring'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .strict()
  .transform((o) => ({ ...o, urgent: o.urgent === 'true' }));

// The code is a string so leading zeros survive.
const verifyPickupSchema = z
  .object({ code: z.string().regex(/^[0-9]{6}$/, 'Code must be exactly 6 digits') })
  .strict();

module.exports = {
  createListingSchema,
  updateListingSchema,
  idParamSchema,
  mineQuerySchema,
  browseQuerySchema,
  verifyPickupSchema,
};