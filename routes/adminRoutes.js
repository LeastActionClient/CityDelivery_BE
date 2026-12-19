const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const { adminLimiter } = require('../middleware/rateLimit');
const { rejectMongoOperators } = require('../middleware/validate');
const ctrl = require('../controllers/requestController');
const contactCtrl = require('../controllers/contactController');

const router = express.Router();

router.use(adminLimiter, requireAdmin, rejectMongoOperators);

router.get('/requests', ctrl.adminList);
router.patch('/requests/:requestId/status', ctrl.adminUpdateStatus);
router.post('/requests/:requestId/retry-notifications', ctrl.adminRetryNotifications);
router.get('/contact-messages', contactCtrl.adminList);

module.exports = router;
