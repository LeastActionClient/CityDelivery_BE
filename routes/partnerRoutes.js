const express = require('express');
const { apiLimiter } = require('../middleware/rateLimit');
const { requirePartnerApiKey } = require('../middleware/partnerAuth');
const controller = require('../controllers/partnerController');

const router = express.Router();

router.use(apiLimiter, requirePartnerApiKey);
router.get('/', (_req, res) => res.json({
  success: true,
  name: 'City Delivery Services Partner API',
  version: 'v1',
  endpoints: {
    deliveries: '/api/partner/v1/deliveries',
    delivery: '/api/partner/v1/deliveries/:deliveryId',
    riders: '/api/partner/v1/riders',
    rider: '/api/partner/v1/riders/:riderId',
  },
}));
router.get('/deliveries', controller.listDeliveries);
router.get('/deliveries/:id', controller.getDelivery);
router.get('/riders', controller.listRiders);
router.get('/riders/:id', controller.getRider);

module.exports = router;
