const SiteSetting = require('../models/SiteSetting');
const AppError = require('../utils/AppError');

async function getSettings() {
  return SiteSetting.findOneAndUpdate(
    { key: 'site' },
    { $setOnInsert: { key: 'site', serviceCity: 'Vellore' } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).lean();
}

exports.publicConfig = async (_req, res, next) => {
  try {
    const settings = await getSettings();
    res.json({ success: true, data: { serviceCity: settings.serviceCity } });
  } catch (err) {
    next(err);
  }
};

exports.adminGet = async (_req, res, next) => {
  try {
    const settings = await getSettings();
    res.json({ success: true, data: { serviceCity: settings.serviceCity, updatedAt: settings.updatedAt } });
  } catch (err) {
    next(err);
  }
};

exports.adminUpdate = async (req, res, next) => {
  try {
    const serviceCity = String(req.body.serviceCity || '').trim();
    if (!serviceCity) throw new AppError('At least one service city is required.', 422, { serviceCity: 'This field is required.' });
    if (serviceCity.length > 200) throw new AppError('Service cities must be 200 characters or fewer.', 422, { serviceCity: 'Maximum 200 characters.' });
    const settings = await SiteSetting.findOneAndUpdate(
      { key: 'site' },
      { $set: { serviceCity }, $setOnInsert: { key: 'site' } },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    ).lean();
    res.json({ success: true, data: { serviceCity: settings.serviceCity, updatedAt: settings.updatedAt } });
  } catch (err) {
    next(err);
  }
};
