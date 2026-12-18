const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const { adminLimiter } = require('../middleware/rateLimit');
const { rejectMongoOperators } = require('../middleware/validate');
const ctrl = require('../controllers/siteController');

const router = express.Router();
const adminRouter = express.Router();
router.get('/config', ctrl.publicConfig);
adminRouter.use(adminLimiter, requireAdmin, rejectMongoOperators);
adminRouter.get('/settings', ctrl.adminGet);
adminRouter.patch('/settings', ctrl.adminUpdate);

module.exports = router;
module.exports.adminRouter = adminRouter;
