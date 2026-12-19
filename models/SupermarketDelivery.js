const mongoose = require('mongoose');

const supermarketDeliverySchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'SupermarketOrder', required: true, unique: true, index: true },
  rider: { type: mongoose.Schema.Types.ObjectId, ref: 'RiderApplication', default: null, index: true },
  assignmentStatus: { type: String, enum: ['UNASSIGNED', 'ASSIGNED', 'CANCELLED'], default: 'UNASSIGNED' },
  assignedAt: Date,
  acceptanceDeadline: Date,
  rejectionHistory: [{ rider: { type: mongoose.Schema.Types.ObjectId, ref: 'RiderApplication' }, reason: String, createdAt: { type: Date, default: Date.now } }],
  pickupTime: Date,
  deliveryTime: Date,
  deliveryDurationMinutes: Number,
  failureReason: { type: String, default: '' },
  failureRemarks: { type: String, default: '' },
  resolutionStatus: { type: String, enum: ['OPEN', 'RESOLVED'], default: 'OPEN' },
}, { timestamps: true });

module.exports = mongoose.model('SupermarketDelivery', supermarketDeliverySchema);
