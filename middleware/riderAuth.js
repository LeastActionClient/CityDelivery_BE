const crypto = require('crypto');
const RiderApplication = require('../models/RiderApplication');
const AppError = require('../utils/AppError');
const { env } = require('../config/env');

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', env.adminApiKey || 'development-rider-secret').update(body).digest('base64url');
  return `${body}.${signature}`;
}

function verify(token) {
  const [body, signature] = String(token || '').split('.');
  if (!body || !signature) return null;
  const expected = crypto.createHmac('sha256', env.adminApiKey || 'development-rider-secret').update(body).digest('base64url');
  if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  return payload.exp > Date.now() ? payload : null;
}

async function requireRider(req, _res, next) {
  try {
    const token = String(req.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const payload = verify(token);
    if (!payload?.riderId) throw new AppError('Rider login is required.', 401);
    const rider = await RiderApplication.findById(payload.riderId);
    if (!rider || !rider.active || rider.applicationStatus !== 'Approved') {
      throw new AppError('Your rider account is not active.', 403);
    }
    req.rider = rider;
    next();
  } catch (err) { next(err instanceof AppError ? err : new AppError('Invalid rider session.', 401)); }
}

module.exports = { requireRider, sign };
