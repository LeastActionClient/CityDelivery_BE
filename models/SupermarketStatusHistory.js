const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'SupermarketOrder', required: true, index: true },
  previousStatus: { type: String, default: '' },
  newStatus: { type: String, required: true },
  updatedBy: { type: String, required: true, maxlength: 120 },
  remarks: { type: String, trim: true, maxlength: 500, default: '' },
}, { timestamps: { createdAt: true, updatedAt: false } });
schema.index({ order: 1, createdAt: 1 });
module.exports = mongoose.model('SupermarketStatusHistory', schema);
