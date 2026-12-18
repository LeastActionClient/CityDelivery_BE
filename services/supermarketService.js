const SupermarketOrder = require('../models/SupermarketOrder');
const SupermarketDelivery = require('../models/SupermarketDelivery');
const SupermarketStatusHistory = require('../models/SupermarketStatusHistory');
const SupermarketIntegrationLog = require('../models/SupermarketIntegrationLog');
const AppError = require('../utils/AppError');

const STATUSES = ['NEW_ORDER', 'AWAITING_ASSIGNMENT', 'ASSIGNED', 'RIDER_ACCEPTED', 'REACHED_STORE', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED', 'CANCELLED'];
const TRANSITIONS = {
  NEW_ORDER: ['AWAITING_ASSIGNMENT', 'CANCELLED'], AWAITING_ASSIGNMENT: ['ASSIGNED', 'CANCELLED'], ASSIGNED: ['RIDER_ACCEPTED', 'AWAITING_ASSIGNMENT', 'CANCELLED'],
  RIDER_ACCEPTED: ['REACHED_STORE', 'AWAITING_ASSIGNMENT', 'DELIVERY_FAILED', 'CANCELLED'], REACHED_STORE: ['PICKED_UP', 'DELIVERY_FAILED'], PICKED_UP: ['OUT_FOR_DELIVERY', 'DELIVERY_FAILED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_FAILED'], DELIVERED: [], DELIVERY_FAILED: ['AWAITING_ASSIGNMENT', 'CANCELLED'], CANCELLED: [],
};

async function setStatus(order, status, actor, remarks = '') {
  if (!STATUSES.includes(status)) throw new AppError(`Invalid delivery status. Use: ${STATUSES.join(', ')}`, 422);
  if (order.status !== status && !TRANSITIONS[order.status].includes(status)) throw new AppError(`Cannot change status from ${order.status} to ${status}.`, 422);
  const previous = order.status;
  order.status = status;
  await order.save();
  await SupermarketStatusHistory.create({ order: order._id, previousStatus: previous, newStatus: status, updatedBy: actor, remarks });
  if (status === 'DELIVERED') {
    await SupermarketDelivery.findOneAndUpdate({ order: order._id }, { deliveryTime: new Date() });
  }
  return order;
}

async function ensureDelivery(order) { return SupermarketDelivery.findOneAndUpdate({ order: order._id }, { $setOnInsert: { order: order._id } }, { new: true, upsert: true }); }
async function logIntegration(eventType, details = {}) { return SupermarketIntegrationLog.create({ eventType, ...details }); }

module.exports = { STATUSES, TRANSITIONS, setStatus, ensureDelivery, logIntegration };
