import { randomBytes } from 'node:crypto';
import Order from '../models/Order.js';
import ApiError from '../utils/ApiError.js';
import logger from '../utils/logger.js';
import { ORDER_STATUS, canTransition, isTerminalStatus } from '../constants/orderStatus.js';
import { getOrderableItemsMap } from './menu.service.js';
import { calculatePricing, estimateDeliveryMinutes } from './pricing.service.js';
import { emitOrderEvent } from '../realtime/socket.js';
import { SOCKET_EVENTS } from '../realtime/events.js';

/**
 * Order domain logic.
 *
 * Dependency direction is strictly one-way:
 *   controller -> orderProgress.service -> order.service -> models
 * Nothing in here knows about timers or HTTP, which is why the whole module is
 * testable with plain function calls.
 */

// Ambiguous glyphs (0/O, 1/I) removed so a reference can be read aloud to
// support without confusion. 32 chars divides 256 evenly => no modulo bias.
const REFERENCE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const REFERENCE_LENGTH = 6;
const MAX_REFERENCE_ATTEMPTS = 5;

function generateReference() {
  const bytes = randomBytes(REFERENCE_LENGTH);
  let suffix = '';
  for (const byte of bytes) suffix += REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length];
  return `FD-${suffix}`;
}

/**
 * Turns validated cart input into frozen line items priced from the DATABASE.
 * Any price the client may have sent is ignored by construction — it never
 * appears in the schema, so it cannot reach this function.
 */
function buildLineItems(items, menuItemsById) {
  return items.map(({ menuItemId, quantity }) => {
    const menuItem = menuItemsById.get(menuItemId);
    return {
      menuItemId: menuItem._id,
      name: menuItem.name,
      imageUrl: menuItem.imageUrl,
      unitPriceMinor: menuItem.priceMinor,
      quantity,
      lineTotalMinor: menuItem.priceMinor * quantity,
    };
  });
}

/**
 * @param {{ items: Array<{menuItemId: string, quantity: number}>, delivery: object }} payload
 */
export async function createOrder(payload) {
  const menuItemsById = await getOrderableItemsMap(payload.items.map((item) => item.menuItemId));

  const lineItems = buildLineItems(payload.items, menuItemsById);
  const pricing = calculatePricing(lineItems);
  const etaMinutes = estimateDeliveryMinutes(
    lineItems.map((line) => menuItemsById.get(line.menuItemId.toString()).preparationMinutes)
  );

  const placedAt = new Date();
  const draft = {
    items: lineItems,
    delivery: payload.delivery,
    pricing: {
      subtotalMinor: pricing.subtotalMinor,
      deliveryFeeMinor: pricing.deliveryFeeMinor,
      taxMinor: pricing.taxMinor,
      totalMinor: pricing.totalMinor,
      currency: pricing.currency,
    },
    status: ORDER_STATUS.RECEIVED,
    statusHistory: [{ status: ORDER_STATUS.RECEIVED, at: placedAt, source: 'system' }],
    placedAt,
    estimatedDeliveryAt: new Date(placedAt.getTime() + etaMinutes * 60_000),
  };

  // A unique index is the only real guarantee against a collision; retry on the
  // (astronomically unlikely) duplicate rather than pre-checking with a read.
  for (let attempt = 1; attempt <= MAX_REFERENCE_ATTEMPTS; attempt += 1) {
    try {
      const order = await Order.create({ ...draft, reference: generateReference() });
      const serialized = order.toJSON();
      emitOrderEvent(SOCKET_EVENTS.ORDER_CREATED, serialized);
      logger.info('Order created', { reference: order.reference, total: pricing.totalMinor });
      return serialized;
    } catch (error) {
      const isDuplicateReference = error?.code === 11000 && error?.keyPattern?.reference;
      if (!isDuplicateReference || attempt === MAX_REFERENCE_ATTEMPTS) throw error;
      logger.warn('Order reference collision, retrying', { attempt });
    }
  }

  throw ApiError.internal('Could not allocate a unique order reference');
}

export async function getOrderById(id) {
  const order = await Order.findById(id);
  if (!order) throw ApiError.notFound('Order not found');
  return order.toJSON();
}

export async function getOrderByReference(reference) {
  const order = await Order.findOne({ reference: reference.toUpperCase() });
  if (!order) throw ApiError.notFound('Order not found');
  return order.toJSON();
}

/**
 * @param {{ status?: string, page?: number, limit?: number }} filters
 */
export async function listOrders(filters = {}) {
  const { status, page = 1, limit = 10 } = filters;
  const query = status ? { status } : {};
  const skip = (page - 1) * limit;

  const [orders, total] = await Promise.all([
    Order.find(query).sort({ placedAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(query),
  ]);

  return {
    orders: orders.map((order) => order.toJSON()),
    meta: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasNextPage: skip + orders.length < total,
    },
  };
}

/**
 * Moves an order to `nextStatus`, enforcing the state machine.
 *
 * The write is a compare-and-swap on the current status. Without that guard the
 * background simulator and a manual PATCH could both read "PREPARING" and both
 * write a successor, producing two transitions from one state.
 *
 * @param {string} id
 * @param {string} nextStatus
 * @param {{ source?: string, note?: string, expectedStatus?: string }} [options]
 */
export async function transitionOrderStatus(id, nextStatus, options = {}) {
  const { source = 'system', note, expectedStatus } = options;

  const current = await Order.findById(id).select('status').lean();
  if (!current) throw ApiError.notFound('Order not found');

  // Used by the simulator: skip quietly if a human already moved the order on.
  if (expectedStatus && current.status !== expectedStatus) return null;

  if (current.status === nextStatus) {
    throw ApiError.conflict(`Order is already "${nextStatus}"`);
  }
  if (isTerminalStatus(current.status)) {
    throw ApiError.conflict(
      `Order is ${current.status.toLowerCase()} and can no longer change status`
    );
  }
  if (!canTransition(current.status, nextStatus)) {
    throw ApiError.conflict(`Cannot move an order from "${current.status}" to "${nextStatus}"`);
  }

  const now = new Date();
  const update = {
    $set: { status: nextStatus },
    $push: { statusHistory: { status: nextStatus, at: now, source, note } },
  };
  if (isTerminalStatus(nextStatus)) update.$set.completedAt = now;

  const updated = await Order.findOneAndUpdate(
    { _id: id, status: current.status }, // <- the compare half of compare-and-swap
    update,
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw ApiError.conflict('Order status changed while this update was in flight — please retry');
  }

  const serialized = updated.toJSON();
  emitOrderEvent(SOCKET_EVENTS.ORDER_STATUS_CHANGED, serialized);
  logger.info('Order status changed', {
    reference: updated.reference,
    from: current.status,
    to: nextStatus,
    source,
  });

  return serialized;
}

/**
 * Editing an order is only allowed before the kitchen starts cooking.
 * Items are re-priced from the database on every edit.
 */
export async function updateOrder(id, payload) {
  const order = await Order.findById(id);
  if (!order) throw ApiError.notFound('Order not found');

  if (order.status !== ORDER_STATUS.RECEIVED) {
    throw ApiError.conflict(
      'This order is already being prepared and can no longer be edited. Cancel it instead.'
    );
  }

  if (payload.items) {
    const menuItemsById = await getOrderableItemsMap(payload.items.map((item) => item.menuItemId));
    const lineItems = buildLineItems(payload.items, menuItemsById);
    const pricing = calculatePricing(lineItems);

    order.items = lineItems;
    order.pricing = {
      subtotalMinor: pricing.subtotalMinor,
      deliveryFeeMinor: pricing.deliveryFeeMinor,
      taxMinor: pricing.taxMinor,
      totalMinor: pricing.totalMinor,
      currency: pricing.currency,
    };
  }

  if (payload.delivery) {
    order.delivery = { ...order.delivery.toObject(), ...payload.delivery };
  }

  await order.save();

  const serialized = order.toJSON();
  emitOrderEvent(SOCKET_EVENTS.ORDER_UPDATED, serialized);
  return serialized;
}

/** Cancellation is just a guarded transition, so the rules live in one table. */
export async function cancelOrder(id, reason) {
  const order = await Order.findById(id).select('status').lean();
  if (!order) throw ApiError.notFound('Order not found');

  if (!canTransition(order.status, ORDER_STATUS.CANCELLED)) {
    const message = isTerminalStatus(order.status)
      ? `This order is already ${order.status.toLowerCase()}.`
      : 'This order has left the restaurant and can no longer be cancelled.';
    throw ApiError.conflict(message);
  }

  await Order.updateOne({ _id: id }, { $set: { cancellationReason: reason } });
  return transitionOrderStatus(id, ORDER_STATUS.CANCELLED, { source: 'customer', note: reason });
}

/** Orders that still need the simulator to move them along. */
export async function findActiveOrders() {
  return Order.find({
    status: { $nin: [ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED] },
  })
    .select('status statusHistory')
    .lean();
}

export default {
  createOrder,
  getOrderById,
  getOrderByReference,
  listOrders,
  transitionOrderStatus,
  updateOrder,
  cancelOrder,
  findActiveOrders,
};
