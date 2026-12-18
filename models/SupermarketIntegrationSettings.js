const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  name: { type: String, default: 'Karpagam CO-OP SuperMarket' },
  status: { type: String, enum: ['NOT_CONFIGURED', 'CONFIGURED', 'CONNECTED', 'DISCONNECTED', 'ERROR'], default: 'NOT_CONFIGURED' },
  baseUrl: { type: String, trim: true, default: 'https://qrvdilvltizqohwczhgk.supabase.co/functions/v1/partner_api' }, incomingOrderEndpoint: { type: String, trim: true, default: '/api/integrations/supermarket/webhook' }, deliveryStatusEndpoint: { type: String, trim: true, default: '/v1/orders/{order_no}/status' },
  authenticationType: { type: String, enum: ['NONE', 'BEARER_TOKEN', 'API_KEY', 'WEBHOOK'], default: 'NONE' },
  apiTokenConfigured: { type: Boolean, default: false }, apiKeyConfigured: { type: Boolean, default: false }, webhookSecretConfigured: { type: Boolean, default: false },
  apiTokenCiphertext: { type: String, select: false, default: '' }, apiKeyCiphertext: { type: String, select: false, default: '' }, webhookSecretCiphertext: { type: String, select: false, default: '' },
}, { timestamps: true });
module.exports = mongoose.model('SupermarketIntegrationSettings', schema);
