'use strict';

// Express 5: req.query is a read-only getter, so only req.body is overwritten.
// Validated params and query are placed on req.validated instead.
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) return next(result.error);

    if (source === 'body') {
      req.body = result.data;
    } else {
      req.validated = { ...(req.validated || {}), [source]: result.data };
    }
    return next();
  };
}

module.exports = validate;