const crypto = require('crypto');
const RiderApplication = require('../models/RiderApplication');
const SupermarketOrder = require('../models/SupermarketOrder');
const SupermarketDelivery = require('../models/SupermarketDelivery');
const SupermarketStatusHistory = require('../models/SupermarketStatusHistory');
const DeliveryBatch = require('../models/DeliveryBatch');
const AppError = require('../utils/AppError');
const { sign } = require('../middleware/riderAuth');
const { sendStatus } = require('../services/karpagamService');
const { expireAssignments } = require('../services/riderAllocationService');
const { ensureDelivery } = require('../services/supermarketService');

const transitions = {
  RIDER_ACCEPTED: ['PICKED_UP', 'CANCELLED'],
  PICKED_UP: ['DELIVERED', 'DELIVERY_FAILED', 'CANCELLED'],
};

function hash(value) { return crypto.createHash('sha256').update(String(value)).digest('hex'); }
function safeRider(r) {
  return { id: r._id, riderId: r.riderId, name: r.personalInformation?.fullName, mobile: r.contactInformation?.mobile, email: r.contactInformation?.email, active: r.active, status: r.applicationStatus, vehicle: r.vehicleInformation };
}
function orderView(o, d) { const plain = typeof o.toObject === 'function' ? o.toObject() : o; return { ...plain, assignment: d ? { id: d._id, status: d.assignmentStatus, assignedAt: d.assignedAt } : null }; }
async function owned(id, riderId) {
  const order = await SupermarketOrder.findOne({ _id: id, assignedRider: riderId });
  if (!order) throw new AppError('Delivery not found or not assigned to you.', 404);
  const delivery = await SupermarketDelivery.findOne({ order: id, rider: riderId }).lean();
  return { order, delivery };
}

exports.login = async (req, res, next) => {
  try {
    const identity = String(req.body.mobile || req.body.riderId || '').trim();
    const password = String(req.body.password || '');
    const rawDigits = identity.replace(/\D/g, '');
    const digits = rawDigits.length > 10 ? rawDigits.slice(-10) : rawDigits;
    const mobilePattern = digits.length >= 10 ? new RegExp(`${digits}$`) : identity;
    const riderCandidates = await RiderApplication.find({ $or: [{ 'contactInformation.mobile': identity }, { 'contactInformation.mobile': mobilePattern }, { riderId: identity.toUpperCase() }] }).limit(5);
    const rider = riderCandidates.find((candidate) => candidate.riderId === identity.toUpperCase() || String(candidate.contactInformation?.mobile || '').replace(/\D/g, '').slice(-10) === digits);
    if (!rider || !rider.passwordHash || hash(password) !== rider.passwordHash) throw new AppError('Invalid rider credentials.', 401);
    if (rider.applicationStatus !== 'Approved') {
      const messages = { Submitted: 'Your rider application is currently under review.', 'Under Review': 'Your rider application is currently under review.', Rejected: 'Your rider application has been rejected. Please contact City Delivery Services.', Inactive: 'Your rider account has been temporarily suspended.' };
      throw new AppError(messages[rider.applicationStatus] || 'Your rider account is not approved.', 403);
    }
    if (!rider.active) throw new AppError('Your rider account has been temporarily suspended.', 403);
    res.json({ success: true, data: { token: sign({ riderId: rider._id.toString(), exp: Date.now() + 1000 * 60 * 60 * 24 * 30 }), rider: safeRider(rider) } });
  } catch (e) { next(e); }
};
exports.profile = async (req, res) => res.json({ success: true, data: safeRider(req.rider) });
exports.deactivate = async (req, res, next) => { try {
  req.rider.active = false;
  await req.rider.save();
  res.json({ success: true, message: 'Your rider account has been deactivated.' });
} catch (e) { next(e); } };
exports.dashboard = async (req, res, next) => { try {
  await expireAssignments();
  const base = { assignedRider: req.rider._id };
  const [orders, counts] = await Promise.all([
    SupermarketOrder.find(base).sort({ updatedAt: -1 }).limit(20).lean(),
    SupermarketOrder.aggregate([{ $match: base }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);
  const stats = Object.fromEntries(counts.map((x) => [x._id, x.count]));
  res.json({ success: true, data: { stats: { newAssignments: stats.ASSIGNED || 0, pending: (stats.RIDER_ACCEPTED || 0) + (stats.REACHED_STORE || 0) + (stats.PICKED_UP || 0), active: stats.OUT_FOR_DELIVERY || 0, completed: stats.DELIVERED || 0, failed: (stats.DELIVERY_FAILED || 0) + (stats.CANCELLED || 0) }, recentOrders: orders } });
} catch (e) { next(e); } };
exports.list = async (req, res, next) => { try { await expireAssignments(); const type = req.query.type; let filter; if (type === 'assignments') { filter = { status: { $in: ['NEW_ORDER', 'AWAITING_ASSIGNMENT', 'ASSIGNED', 'RIDER_ACCEPTED', 'PICKED_UP'] } }; } else { filter = { assignedRider: req.rider._id }; if (type === 'active') filter.status = { $nin: ['DELIVERED', 'DELIVERY_FAILED', 'CANCELLED'] }; if (type === 'history') filter.status = { $in: ['DELIVERED', 'DELIVERY_FAILED', 'CANCELLED'] }; } const query = SupermarketOrder.find(filter).sort({ updatedAt: -1 }).limit(100); if (type === 'assignments') query.populate('assignedRider', 'riderId personalInformation.fullName contactInformation.mobile'); const orders = await query.lean(); res.json({ success: true, data: orders }); } catch (e) { next(e); } };
exports.batches = async (req, res, next) => { try { const batches = await DeliveryBatch.find({ rider: req.rider._id }).populate('orders').sort({ updatedAt: -1 }).limit(50).lean(); res.json({ success: true, data: batches }); } catch (e) { next(e); } };
exports.batchDetail = async (req, res, next) => { try { const batch = await DeliveryBatch.findOne({ _id: req.params.id, rider: req.rider._id }).populate('orders').lean(); if (!batch) throw new AppError('Batch not found or not assigned to you.', 404); res.json({ success: true, data: batch }); } catch (e) { next(e); } };
exports.detail = async (req, res, next) => { try { const { order, delivery } = await owned(req.params.id, req.rider._id); res.json({ success: true, data: orderView(order, delivery) }); } catch (e) { next(e); } };
exports.accept = async (req, res, next) => { try { const updated = await SupermarketOrder.findOneAndUpdate({ _id: req.params.id, status: { $in: ['NEW_ORDER', 'AWAITING_ASSIGNMENT', 'ASSIGNED'] }, $or: [{ assignedRider: null }, { assignedRider: req.rider._id }] }, { $set: { assignedRider: req.rider._id, status: 'RIDER_ACCEPTED' } }, { new: true }).lean(); if (!updated) throw new AppError('This order has already been accepted by another rider.', 409); const delivery = await ensureDelivery(updated); delivery.rider = req.rider._id; delivery.assignmentStatus = 'ASSIGNED'; delivery.assignedAt = delivery.assignedAt || new Date(); delivery.acceptanceDeadline = null; await delivery.save(); await SupermarketStatusHistory.create({ order: updated._id, previousStatus: 'NEW_ORDER', newStatus: 'RIDER_ACCEPTED', updatedBy: `rider:${req.rider.riderId}`, remarks: 'Accepted by rider from available orders' }); res.json({ success: true, data: updated }); } catch (e) { next(e); } };
exports.reject = async (req, res, next) => { try {
  // Accept either ownership marker. Older assignments can have the rider on
  // SupermarketDelivery while assignedRider on the order is stale or empty.
  const delivery = await SupermarketDelivery.findOne({ order: req.params.id, rider: req.rider._id }).lean();
  const ownership = [{ assignedRider: req.rider._id }];
  if (delivery) ownership.push({ _id: req.params.id });
  const updated = await SupermarketOrder.findOneAndUpdate(
    { _id: req.params.id, status: { $in: ['ASSIGNED', 'RIDER_ACCEPTED'] }, $or: ownership },
    { $set: { assignedRider: null, status: 'AWAITING_ASSIGNMENT' } },
    { new: true }
  ).lean();
  if (!updated) throw new AppError('This assignment is no longer available. It may already be picked up or released.', 409);
  await SupermarketDelivery.updateOne(
    { order: updated._id },
    { $set: { rider: null, assignmentStatus: 'UNASSIGNED', acceptanceDeadline: null }, $push: { rejectionHistory: { rider: req.rider._id, reason: String(req.body.reason || 'Not specified').slice(0, 300) } } }
  );
  res.json({ success: true, data: { order: updated, reassigned: false } });
} catch (e) { next(e); } };
exports.status = async (req, res, next) => { try { const nextStatus = String(req.body.status || '').toUpperCase(); const { order } = await owned(req.params.id, req.rider._id); const previousStatus = order.status; if (!transitions[previousStatus]?.includes(nextStatus)) throw new AppError(`Cannot change ${previousStatus} to ${nextStatus}.`, 422); if (nextStatus === 'DELIVERED') { const expected = Number(order.toCollect || 0); const actual = Number(req.body.cashCollected ?? 0); if (Math.abs(expected - actual) > 0.01) throw new AppError(`Cash collected must equal ₹${expected.toFixed(2)}.`, 422); order.cashCollected = actual; } order.status = nextStatus; if (nextStatus === 'DELIVERY_FAILED') order.failed = { reason: String(req.body.reason || 'OTHER'), remarks: String(req.body.remarks || '').slice(0, 500), resolved: false }; await order.save(); await SupermarketStatusHistory.create({ order: order._id, previousStatus, newStatus: nextStatus, updatedBy: `rider:${req.rider.riderId}`, remarks: req.body.remarks || '' }); if (order.source !== 'TEST') { const externalStatus = { OUT_FOR_DELIVERY: 'out_for_delivery', DELIVERED: 'delivered', DELIVERY_FAILED: 'cancelled' }[nextStatus]; if (externalStatus) { const body = externalStatus === 'delivered' ? { cash_collected: Number(order.cashCollected || 0) } : externalStatus === 'cancelled' ? { reason: String(req.body.reason || 'other').toLowerCase(), note: String(req.body.remarks || '') } : { driver_name: req.rider.personalInformation?.fullName || '', driver_phone: req.rider.contactInformation?.mobile || '' }; try { await sendStatus(order.externalOrderId, externalStatus, body); } catch (_) { /* delivery remains recorded; retry worker can reconcile later */ } } } res.json({ success: true, data: order }); } catch (e) { next(e); } };
exports.deviceToken = async (req, res, next) => { try { const token = String(req.body.token || '').trim(); if (!token) throw new AppError('Device token is required.', 422); await RiderApplication.updateOne({ _id: req.rider._id }, { $addToSet: { deviceTokens: token } }); res.json({ success: true }); } catch (e) { next(e); } };
exports.changePassword = async (req, res, next) => { try { const current = String(req.body.currentPassword || ''); const nextPassword = String(req.body.newPassword || ''); if (!req.rider.passwordHash || hash(current) !== req.rider.passwordHash) throw new AppError('Current password is incorrect.', 401); if (nextPassword.length < 8) throw new AppError('New password must be at least 8 characters.', 422); req.rider.passwordHash = hash(nextPassword); await req.rider.save(); res.json({ success: true, message: 'Password changed successfully.' }); } catch (e) { next(e); } };
