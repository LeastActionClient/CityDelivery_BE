const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  nameTamil: { type: String, trim: true, default: '' }, pack: { type: String, trim: true, default: '' },
  quantity: { type: Number, required: true, min: 1 },
  price: { type: Number, required: true, min: 0 }, mrp: { type: Number, min: 0, default: 0 }, gstRate: { type: Number, min: 0, default: 0 },
  total: { type: Number, required: true, min: 0 },
}, { _id: false });

const addressSchema = new mongoose.Schema({
  address: { type: String, required: true, trim: true, maxlength: 500 },
  area: { type: String, trim: true, maxlength: 120, default: '' },
  city: { type: String, trim: true, maxlength: 80, default: '' },
  pincode: { type: String, trim: true, maxlength: 12, default: '' },
  landmark: { type: String, trim: true, maxlength: 180, default: '' },
  instructions: { type: String, trim: true, maxlength: 500, default: '' },
}, { _id: false });

const supermarketOrderSchema = new mongoose.Schema({
  internalOrderId: { type: String, required: true, unique: true, index: true },
  externalOrderId: { type: String, required: true, trim: true, maxlength: 120, index: true },
  supermarket: { name: { type: String, default: 'Karpagam CO-OP SuperMarket' }, code: { type: String, default: 'KARPAGAM_COOP' } },
  branch: { name: { type: String, trim: true, default: '' }, pickupAddress: { type: String, trim: true, default: '' }, contactNumber: { type: String, trim: true, default: '' } },
  customer: { name: { type: String, required: true, trim: true }, phone: { type: String, required: true, trim: true }, alternatePhone: { type: String, trim: true, default: '' }, email: { type: String, trim: true, lowercase: true, default: '' } },
  deliveryAddress: { type: addressSchema, required: true },
  deliveryLocation: { latitude: Number, longitude: Number, distanceKm: Number, mapsUrl: { type: String, default: '' } },
  deliverySlot: { date: String, label: String },
  items: { type: [itemSchema], default: [] },
  subtotal: { type: Number, min: 0, default: 0 }, discount: { type: Number, min: 0, default: 0 }, couponCode: { type: String, default: '' }, deliveryCharge: { type: Number, min: 0, default: 0 }, walletUsed: { type: Number, min: 0, default: 0 }, toCollect: { type: Number, min: 0, default: 0 }, cashCollected: { type: Number, min: 0, default: null },
  totalAmount: { type: Number, min: 0, default: 0 },
  payment: { method: { type: String, default: 'COD' }, status: { type: String, enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED'], default: 'PENDING' } },
  status: { type: String, enum: ['NEW_ORDER', 'AWAITING_ASSIGNMENT', 'ASSIGNED', 'RIDER_ACCEPTED', 'REACHED_STORE', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED', 'CANCELLED'], default: 'NEW_ORDER', index: true },
  source: { type: String, enum: ['API', 'WEBHOOK', 'EMAIL', 'MANUAL', 'TEST'], default: 'TEST', index: true },
  externalStatus: { type: String, default: '' }, storeEventId: { type: String, default: '' },
  assignedRider: { type: mongoose.Schema.Types.ObjectId, ref: 'RiderApplication', default: null, index: true },
  failed: { reason: { type: String, default: '' }, remarks: { type: String, default: '' }, resolved: { type: Boolean, default: false } },
}, { timestamps: true });

supermarketOrderSchema.index({ supermarket: 1, externalOrderId: 1 }, { unique: true });
supermarketOrderSchema.index({ createdAt: -1 });
module.exports = mongoose.model('SupermarketOrder', supermarketOrderSchema);
