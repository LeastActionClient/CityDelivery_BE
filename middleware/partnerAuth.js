const crypto = require('crypto');
const { env } = require('../config/env');
const AppError = require('../utils/AppError');

function requirePartnerApiKey(req, _res, next) {
  if (!env.partnerApiKey) {
    return next(new AppError('Partner API is not configured.', 503));
  }

  const provided = Buffer.from(String(req.get('x-api-key') || ''));
  const expected = Buffer.from(env.partnerApiKey);
  const valid = provided.length === expected.length && crypto.timingSafeEqual(provided, expected);

  if (!valid) return next(new AppError('Unauthorized.', 401));
  req.partner = { name: 'delivery-partner' };
  next();
}

module.exports = { requirePartnerApiKey };
