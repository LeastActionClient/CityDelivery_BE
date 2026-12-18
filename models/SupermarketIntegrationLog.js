const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  eventType: { type: String, required: true }, deliveryId: { type: String, index: true, sparse: true }, requestReference: String, responseStatus: Number, errorMessage: String, metadata: mongoose.Schema.Types.Mixed,
}, { timestamps: { createdAt: true, updatedAt: false } });
schema.index({ createdAt: -1 });
module.exports = mongoose.model('SupermarketIntegrationLog', schema);
