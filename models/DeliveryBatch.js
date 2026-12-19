const mongoose = require('mongoose');

const deliveryBatchSchema = new mongoose.Schema({
  batchId: { type: String, required: true, unique: true, index: true },
  supermarket: { name: { type: String, default: 'Karpagam CO-OP SuperMarket' }, code: { type: String, default: 'KARPAGAM_COOP' } },
  orders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'SupermarketOrder' }],
  rider: { type: mongoose.Schema.Types.ObjectId, ref: 'RiderApplication', default: null, index: true },
  vehicleType: { type: String, enum: ['TWO_WHEELER', 'FOUR_WHEELER'], required: true },
  status: { type: String, enum: ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'PARTIALLY_COMPLETED', 'COMPLETED', 'CANCELLED'], default: 'ASSIGNED', index: true },
  assignedAt: Date,
}, { timestamps: true });

module.exports = mongoose.model('DeliveryBatch', deliveryBatchSchema);
