'use strict';

const mongoose = require('mongoose');
const { ROLES } = require('../utils/constants');

const hideSecrets = (doc, ret) => {
  delete ret.passwordHash;
  delete ret.__v;
  return ret;
};

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address'],
    },
    passwordHash: { type: String, required: true, select: false },
    // Admin is deliberately not a registrable role.
    role: { type: String, enum: Object.values(ROLES), required: true },
    orgName: {
      type: String,
      required: [true, 'Organisation name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    phone: {
      type: String,
      required: [true, 'Phone is required'],
      match: [/^[0-9]{10}$/, 'Phone must be 10 digits'],
    },
    address: { type: String, required: true, trim: true, maxlength: 200 },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: { transform: hideSecrets },
    toObject: { transform: hideSecrets },
  }
);

module.exports = mongoose.model('User', userSchema);