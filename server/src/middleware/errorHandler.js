function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const message =
    status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal Server Error'
      : err.message || 'Internal Server Error';

  // Log server-side in both dev and production, but never expose stack traces in HTTP response.
  console.error(err.stack || err.message || err);

  res.status(status).json({ error: 'INTERNAL_ERROR', message });
}

module.exports = errorHandler;
