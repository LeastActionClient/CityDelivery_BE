const express = require('express');
const { apiLimiter } = require('../middleware/rateLimit');
const { requirePartnerApiKey } = require('../middleware/partnerAuth');
const controller = require('../controllers/partnerController');

const router = express.Router();

router.use(apiLimiter, requirePartnerApiKey);
router.get('/deliveries', controller.listDeliveries);
router.get('/deliveries/:id', controller.getDelivery);
router.get('/riders', controller.listRiders);
router.get('/riders/:id', controller.getRider);

module.exports = router;
