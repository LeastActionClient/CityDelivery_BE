const SupermarketIntegrationSettings = require('../models/SupermarketIntegrationSettings');
const SupermarketIntegrationLog = require('../models/SupermarketIntegrationLog');
const { env } = require('../config/env');
const crypto = require('crypto');

const key = () => crypto.createHash('sha256').update(String(env.supermarketSecretsKey || 'unconfigured')).digest();
function decrypt(value) {
  if (!value) return '';
  try { const [ivHex, tagHex, dataHex] = value.split(':'); const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(ivHex, 'hex')); decipher.setAuthTag(Buffer.from(tagHex, 'hex')); return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8'); } catch { return ''; }
}

async function credentials() {
  const settings = await SupermarketIntegrationSettings.findOne().select('+apiTokenCiphertext +apiKeyCiphertext').lean();
  const storedBaseUrl = settings?.baseUrl || '';
  const staleBaseUrl = 'qrvdilvltizqohwczhg.supabase.co';
  const baseUrl = storedBaseUrl.includes(staleBaseUrl) ? env.karpagam.baseUrl : (storedBaseUrl || env.karpagam.baseUrl);
  return { baseUrl, apiKey: env.karpagam.apiKey || decrypt(settings?.apiKeyCiphertext) || decrypt(settings?.apiTokenCiphertext), webhookSecret: env.karpagam.webhookSecret || decrypt(settings?.webhookSecretCiphertext) };
}

async function sendStatus(orderNo, status, fields = {}) {
  const config = await credentials();
  if (!config.apiKey) return { configured: false, skipped: true };
  const response = await fetch(`${config.baseUrl.replace(/\/$/, '')}/v1/orders/${encodeURIComponent(orderNo)}/status`, { method: 'POST', headers: { 'x-api-key': config.apiKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ status, ...fields }) });
  const body = await response.json().catch(() => ({}));
  await SupermarketIntegrationLog.create({ eventType: 'STATUS_UPDATE', requestReference: orderNo, responseStatus: response.status, errorMessage: response.ok ? '' : body.error || 'Karpagam status update failed', metadata: { status, body } });
  if (!response.ok) { const error = new Error(body.detail || body.error || 'Karpagam status update failed'); error.status = response.status; throw error; }
  return { configured: true, data: body };
}

async function fetchOpenOrders(updatedSince) {
  const config = await credentials();
  if (!config.apiKey) return { configured: false, orders: [] };
  const url = new URL(`${config.baseUrl.replace(/\/$/, '')}/v1/orders`);
  if (updatedSince) url.searchParams.set('updated_since', new Date(updatedSince).toISOString());
  const response = await fetch(url, { headers: { 'x-api-key': config.apiKey, Accept: 'application/json' } });
  const body = await response.json().catch(() => ({}));
  await SupermarketIntegrationLog.create({ eventType: 'ORDER_CATCH_UP', responseStatus: response.status, errorMessage: response.ok ? '' : body.error || 'Karpagam order catch-up failed', metadata: { updatedSince } });
  if (!response.ok) { const error = new Error(body.detail || body.error || 'Karpagam order catch-up failed'); error.status = response.status; throw error; }
  return { configured: true, orders: Array.isArray(body.orders) ? body.orders : [] };
}

async function verifyWebhook(timestamp, signature, rawBody) {
  const config = await credentials(); if (!config.webhookSecret) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)); if (!Number.isFinite(age) || age > 300) return false;
  const expected = `sha256=${crypto.createHmac('sha256', config.webhookSecret).update(`${timestamp}.${rawBody}`).digest('hex')}`;
  const a = Buffer.from(String(signature || '')); const b = Buffer.from(expected); return a.length === b.length && crypto.timingSafeEqual(a, b);
}
module.exports = { sendStatus, verifyWebhook, fetchOpenOrders };
