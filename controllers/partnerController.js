const mongoose = require('mongoose');
const SupermarketDelivery = require('../models/SupermarketDelivery');
const SupermarketOrder = require('../models/SupermarketOrder');
const RiderApplication = require('../models/RiderApplication');
const AppError = require('../utils/AppError');

const MAX_LIMIT = 100;

function parseDate(value, field) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new AppError(`Invalid ${field}.`, 400);
  return date;
}

function riderPayload(rider) {
  if (!rider) return null;
  return {
    riderId: rider.riderId || null,
    name: rider.personalInformation?.fullName || null,
    mobile: rider.contactInformation?.mobile || null,
    vehicleType: rider.vehicleInformation?.vehicleType || null,
    vehicleRegistrationNumber: rider.vehicleInformation?.registrationNumber || null,
    active: Boolean(rider.active),
    status: rider.applicationStatus || null,
  };
}

function deliveryPayload(delivery) {
  const order = delivery.order || {};
  return {
    deliveryId: String(delivery._id),
    internalOrderId: order.internalOrderId || null,
    externalOrderId: order.externalOrderId || null,
    status: order.status || null,
    externalStatus: order.externalStatus || null,
    assignmentStatus: delivery.assignmentStatus || null,
    customer: order.customer ? {
      name: order.customer.name || null,
      phone: order.customer.phone || null,
    } : null,
    deliveryAddress: order.deliveryAddress || null,
    deliveryLocation: order.deliveryLocation || null,
    deliverySlot: order.deliverySlot || null,
    branch: order.branch || null,
    toCollect: order.toCollect ?? null,
    payment: order.payment ? { method: order.payment.method, status: order.payment.status } : null,
    rider: riderPayload(delivery.rider),
    assignedAt: delivery.assignedAt || null,
    pickupTime: delivery.pickupTime || null,
    deliveryTime: delivery.deliveryTime || null,
    deliveryDurationMinutes: delivery.deliveryDurationMinutes ?? null,
    failureReason: delivery.failureReason || null,
    failureRemarks: delivery.failureRemarks || null,
    createdAt: delivery.createdAt || null,
    updatedAt: delivery.updatedAt || null,
  };
}

function deliveryPopulate(query) {
  return query
    .populate({ path: 'order', select: '-items -identityVerification -paymentInformation' })
    .populate({
      path: 'rider',
      select: 'riderId personalInformation.fullName contactInformation.mobile vehicleInformation.vehicleType vehicleInformation.registrationNumber active applicationStatus',
    });
}

exports.listDeliveries = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), MAX_LIMIT);
    const filter = {};
    if (req.query.status) {
      const orders = await SupermarketOrder.find({ status: String(req.query.status).toUpperCase() }).select('_id').lean();
      filter.order = { $in: orders.map((order) => order._id) };
    }

    const updatedSince = parseDate(req.query.updated_since, 'updated_since');
    if (updatedSince) filter.updatedAt = { $gte: updatedSince };

    const query = SupermarketDelivery.find(filter).sort({ updatedAt: -1 }).limit(limit);
    const deliveries = await deliveryPopulate(query).lean();
    res.json({
      success: true,
      data: deliveries.map(deliveryPayload),
      meta: { count: deliveries.length, limit, updatedSince: updatedSince?.toISOString() || null },
    });
  } catch (error) {
    next(error);
  }
};

exports.getDelivery = async (req, res, next) => {
  try {
    const id = String(req.params.id || '');
    let query;
    if (mongoose.isValidObjectId(id)) {
      query = SupermarketDelivery.findById(id);
    } else {
      const order = await SupermarketOrder.findOne({ externalOrderId: id }).select('_id').lean();
      query = order ? SupermarketDelivery.findOne({ order: order._id }) : SupermarketDelivery.findOne({ _id: null });
    }
    const delivery = await deliveryPopulate(query).lean();
    if (!delivery) {
      throw new AppError('Delivery not found.', 404);
    }
    res.json({ success: true, data: deliveryPayload(delivery) });
  } catch (error) {
    next(error);
  }
};

exports.listRiders = async (_req, res, next) => {
  try {
    const riders = await RiderApplication.find({ active: true, applicationStatus: 'Approved' })
      .select('riderId personalInformation.fullName contactInformation.mobile vehicleInformation.vehicleType vehicleInformation.registrationNumber active applicationStatus')
      .sort({ 'personalInformation.fullName': 1 })
      .lean();
    res.json({ success: true, data: riders.map(riderPayload) });
  } catch (error) {
    next(error);
  }
};

exports.getRider = async (req, res, next) => {
  try {
    const id = String(req.params.id || '');
    const rider = await RiderApplication.findOne({
      $or: [{ _id: mongoose.isValidObjectId(id) ? id : null }, { riderId: id }],
      active: true,
      applicationStatus: 'Approved',
    })
      .select('riderId personalInformation.fullName contactInformation.mobile vehicleInformation.vehicleType vehicleInformation.registrationNumber active applicationStatus')
      .lean();
    if (!rider) throw new AppError('Rider not found.', 404);
    res.json({ success: true, data: riderPayload(rider) });
  } catch (error) {
    next(error);
  }
};
