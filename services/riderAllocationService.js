const RiderApplication = require('../models/RiderApplication');
const SupermarketOrder = require('../models/SupermarketOrder');
const SupermarketDelivery = require('../models/SupermarketDelivery');
const SupermarketStatusHistory = require('../models/SupermarketStatusHistory');
const DeliveryBatch = require('../models/DeliveryBatch');
const { ensureDelivery } = require('./supermarketService');

// Karpagam uses `confirmed` for an order that is ready for our delivery
// workflow. Keep the partner-specific aliases together so both API catch-up
// and webhook allocation use the same rule.
const READY_STATES = new Set(['confirmed', 'packed', 'ready_for_pickup']);

function riderVehicleType(rider) {
  const value = String(rider.vehicleInformation?.vehicleType || '').toLowerCase();
  if (value.includes('three') || value.includes('mini') || value.includes('truck') || value.includes('van')) return null;
  return value.includes('car') || value.includes('four') ? 'FOUR_WHEELER' : 'TWO_WHEELER';
}

async function allocateOrder(order) {
  if (!READY_STATES.has(String(order.externalStatus || '').toLowerCase())) return null;
  if (order.assignedRider || ['DELIVERED', 'CANCELLED'].includes(order.status)) return null;

  const riders = await RiderApplication.find({ active: true, applicationStatus: 'Approved' }).lean();
  if (!riders.length) return null;
  const requiresFourWheeler = Number(order.items?.length || 0) > 10;
  const eligible = riders.filter((rider) => !requiresFourWheeler || riderVehicleType(rider) === 'FOUR_WHEELER');
  if (!eligible.length) return null;

  const workloads = await Promise.all(eligible.map(async (rider) => ({
    rider,
    activeCount: await SupermarketOrder.countDocuments({ assignedRider: rider._id, status: { $nin: ['DELIVERED', 'DELIVERY_FAILED', 'CANCELLED'] } }),
  })));
  workloads.sort((a, b) => a.activeCount - b.activeCount || String(a.rider._id).localeCompare(String(b.rider._id)));
  const selected = workloads[0].rider;
  const updated = await SupermarketOrder.findOneAndUpdate(
    { _id: order._id, assignedRider: null, status: { $in: ['NEW_ORDER', 'AWAITING_ASSIGNMENT'] } },
    { $set: { assignedRider: selected._id, status: 'ASSIGNED' } },
    { new: true }
  );
  if (!updated) return null;
  const delivery = await ensureDelivery(updated);
  delivery.rider = selected._id;
  delivery.assignmentStatus = 'ASSIGNED';
  delivery.assignedAt = new Date();
  delivery.acceptanceDeadline = null;
  await delivery.save();
  await SupermarketStatusHistory.create({ order: updated._id, previousStatus: order.status, newStatus: 'ASSIGNED', updatedBy: 'auto-allocation', remarks: 'Least-active approved rider selected' });
  return { order: updated, rider: selected };
}

async function expireAssignments() {
  // Assignment expiry is intentionally disabled. A rider assignment remains
  // available until the rider accepts it or explicitly rejects it.
  return 0;
}

async function allocateReadyOrders() {
  const batchAssignments = await createCompatibleBatches();
  const orders = await SupermarketOrder.find({ externalStatus: { $in: [...READY_STATES] }, assignedRider: null, status: { $in: ['NEW_ORDER', 'AWAITING_ASSIGNMENT'] } }).sort({ createdAt: 1 }).limit(200);
  const assigned = [];
  for (const order of orders) {
    const result = await allocateOrder(order);
    if (result) assigned.push(result);
  }
  return [...batchAssignments, ...assigned];
}

async function createCompatibleBatches() {
  const riders = await RiderApplication.find({ active: true, applicationStatus: 'Approved' }).lean();
  const fourWheeler = riders.filter((rider) => riderVehicleType(rider) === 'FOUR_WHEELER');
  if (!fourWheeler.length) return [];
  const orders = await SupermarketOrder.find({ externalStatus: { $in: [...READY_STATES] }, assignedRider: null, status: { $in: ['NEW_ORDER', 'AWAITING_ASSIGNMENT'] } }).sort({ createdAt: 1 }).limit(200);
  const groups = new Map();
  for (const order of orders) {
    const key = `${order.branch?.name || 'default'}|${order.deliverySlot?.date || ''}|${order.deliverySlot?.label || ''}`;
    const group = groups.get(key) || [];
    if (group.length < 5) group.push(order);
    groups.set(key, group);
  }
  const created = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const rider = fourWheeler[created.length % fourWheeler.length];
    const batch = await DeliveryBatch.create({ batchId: `CDS-BATCH-${Date.now()}-${created.length + 1}`, orders: group.map((order) => order._id), rider: rider._id, vehicleType: 'FOUR_WHEELER', status: 'ASSIGNED', assignedAt: new Date() });
    const ids = group.map((order) => order._id);
    await SupermarketOrder.updateMany({ _id: { $in: ids }, assignedRider: null, status: { $in: ['NEW_ORDER', 'AWAITING_ASSIGNMENT'] } }, { $set: { assignedRider: rider._id, status: 'ASSIGNED' } });
    await SupermarketDelivery.updateMany({ order: { $in: ids } }, { $set: { rider: rider._id, assignmentStatus: 'ASSIGNED', assignedAt: new Date(), acceptanceDeadline: null } });
    await SupermarketStatusHistory.insertMany(group.map((order) => ({ order: order._id, previousStatus: order.status, newStatus: 'ASSIGNED', updatedBy: 'auto-batching', remarks: `Assigned in batch ${batch.batchId}` })));
    created.push({ order: group[0], orders: group, rider, batch });
  }
  return created;
}

module.exports = { allocateOrder, allocateReadyOrders, expireAssignments, riderVehicleType };
