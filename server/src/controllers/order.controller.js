import asyncHandler from '../middleware/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as orderService from '../services/order.service.js';
import {
  scheduleOrderProgression,
  clearScheduledProgression,
} from '../services/orderProgress.service.js';
import { isTerminalStatus, ORDER_STATUS_LABELS } from '../constants/orderStatus.js';

export const createOrder = asyncHandler(async (req, res) => {
  const order = await orderService.createOrder(req.body);

  // Kick off the simulated kitchen. Fire-and-forget: the HTTP response must
  // not wait on a timer, and a scheduling failure must not fail the order.
  scheduleOrderProgression(order.id, order.status);

  return sendSuccess(res, { data: order, status: 201 });
});

export const listOrders = asyncHandler(async (req, res) => {
  const { orders, meta } = await orderService.listOrders(req.validatedQuery);
  return sendSuccess(res, { data: orders, meta });
});

export const getOrder = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderById(req.params.id);
  return sendSuccess(res, { data: order });
});

export const getOrderByReference = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderByReference(req.params.reference);
  return sendSuccess(res, { data: order });
});

export const updateOrder = asyncHandler(async (req, res) => {
  const order = await orderService.updateOrder(req.params.id, req.body);
  return sendSuccess(res, { data: order });
});

/**
 * Manual status override (staff/ops action, also handy for demoing without
 * waiting on the timers). Re-syncs the simulator with whatever a human did.
 */
export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;
  const order = await orderService.transitionOrderStatus(req.params.id, status, {
    source: 'staff',
    note,
  });

  if (isTerminalStatus(order.status)) {
    clearScheduledProgression(order.id);
  } else {
    scheduleOrderProgression(order.id, order.status);
  }

  return sendSuccess(res, { data: order });
});

export const cancelOrder = asyncHandler(async (req, res) => {
  const order = await orderService.cancelOrder(req.params.id, req.body?.reason);
  clearScheduledProgression(order.id);
  return sendSuccess(res, { data: order });
});

/** Lets the UI render labels/steps without hard-coding the state machine. */
export const getStatusCatalogue = asyncHandler(async (_req, res) =>
  sendSuccess(res, {
    data: Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label })),
  })
);

export default {
  createOrder,
  listOrders,
  getOrder,
  getOrderByReference,
  updateOrder,
  updateOrderStatus,
  cancelOrder,
  getStatusCatalogue,
};
