'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const healthRoutes = require('./routes/health.routes');
const apiRoutes = require('./routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Render sits behind a proxy; needed so rate limiting sees the real client IP.
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

// Security middleware
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Routes: /health (Stage A) and /api/health both work.
app.use('/', healthRoutes);
app.use('/api', healthRoutes);
app.use('/api', apiRoutes);

// 404 then central error handling (always last)
app.use(notFound);
app.use(errorHandler);

module.exports = app;