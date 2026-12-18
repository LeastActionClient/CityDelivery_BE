const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const { adminLimiter } = require('../middleware/rateLimit');
const ctrl = require('../controllers/supermarketController');
const router = express.Router();
// Until webhook authentication is configured, this ingestion endpoint is kept behind the existing admin key.
router.post('/orders', requireAdmin, ctrl.receiveOrder);
router.post('/delivery-status', requireAdmin, (_req, res) => res.status(501).json({ success: false, message: 'Delivery status push is pending official supermarket API documentation.' }));
router.post('/webhook', adminLimiter, ctrl.karpagamWebhook);
module.exports = router;
