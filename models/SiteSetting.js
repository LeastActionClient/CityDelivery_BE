const mongoose = require('mongoose');

const siteSettingSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, default: 'site' },
  serviceCity: { type: String, required: true, trim: true, maxlength: 200, default: 'Vellore' },
}, { timestamps: true });

module.exports = mongoose.model('SiteSetting', siteSettingSchema);
