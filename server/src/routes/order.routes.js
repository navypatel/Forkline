import { Router } from 'express';
import { validateBody, validateQuery, validateParams } from '../middleware/validate.js';
import { orderWriteLimiter } from '../middleware/rateLimiter.js';
import {
  createOrderSchema,
  updateOrderSchema,
  updateOrderStatusSchema,
  cancelOrderSchema,
  orderIdParamSchema,
  listOrdersQuerySchema,
} from '../validation/schemas.js';
import * as orderController from '../controllers/order.controller.js';

const router = Router();

/**
 * POST   /api/orders                 place an order
 * GET    /api/orders                 list orders (paginated, filter by status)
 * GET    /api/orders/statuses        status catalogue for the UI
 * GET    /api/orders/reference/:ref  look up by human-readable reference
 * GET    /api/orders/:id             fetch one order
 * PATCH  /api/orders/:id             edit items/address before preparation
 * PATCH  /api/orders/:id/status      move the order along the state machine
 * POST   /api/orders/:id/cancel      cancel (guarded by the state machine)
 */

router.post('/', orderWriteLimiter, validateBody(createOrderSchema), orderController.createOrder);
router.get('/', validateQuery(listOrdersQuerySchema), orderController.listOrders);

// Static segments first so they are not swallowed by /:id.
router.get('/statuses', orderController.getStatusCatalogue);
router.get('/reference/:reference', orderController.getOrderByReference);

router.get('/:id', validateParams(orderIdParamSchema), orderController.getOrder);

router.patch(
  '/:id',
  orderWriteLimiter,
  validateParams(orderIdParamSchema),
  validateBody(updateOrderSchema),
  orderController.updateOrder
);

router.patch(
  '/:id/status',
  orderWriteLimiter,
  validateParams(orderIdParamSchema),
  validateBody(updateOrderStatusSchema),
  orderController.updateOrderStatus
);

router.post(
  '/:id/cancel',
  orderWriteLimiter,
  validateParams(orderIdParamSchema),
  validateBody(cancelOrderSchema),
  orderController.cancelOrder
);

export default router;
