const ContactMessage = require('../models/ContactMessage');
const { notifyContact } = require('../services/emailService');

// POST /api/contact
exports.createContact = async (req, res, next) => {
  try {
    if (req.body.website) {
      return res.status(201).json({ success: true, message: 'Thanks — your message has been sent.' });
    }
    const { name, email, subject, message } = req.body;
    const doc = await ContactMessage.create({ name, email, subject: subject || '', message });
    await notifyContact(doc);
    res.status(201).json({
      success: true,
      message: 'Thanks — your message has been received. We will get back to you soon.',
    });
  } catch (err) {
    next(err);
  }
};

exports.adminList = async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 100);
    const filter = {};
    if (req.query.q) {
      const rx = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { subject: rx }, { message: rx }];
    }
    const [items, total] = await Promise.all([
      ContactMessage.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      ContactMessage.countDocuments(filter),
    ]);
    res.json({ success: true, data: { items, total, page, pages: Math.ceil(total / limit) } });
  } catch (err) { next(err); }
};
