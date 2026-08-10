import { Router } from 'express';
import mongoose from 'mongoose';
import menuRoutes from './menu.routes.js';
import orderRoutes from './order.routes.js';
import { sendSuccess } from '../utils/apiResponse.js';
import env from '../config/env.js';

const router = Router();

const MONGO_STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];

/** Liveness/readiness probe for the hosting platform. */
router.get('/health', (_req, res) =>
  sendSuccess(res, {
    data: {
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      environment: env.NODE_ENV,
      database: MONGO_STATES[mongoose.connection.readyState] ?? 'unknown',
      timestamp: new Date().toISOString(),
    },
  })
);

/** Small discovery document — handy when the API URL is opened in a browser. */
router.get('/', (_req, res) =>
  sendSuccess(res, {
    data: {
      name: 'Food Delivery — Order Management API',
      version: '1.0.0',
      endpoints: {
        menu: '/api/menu',
        categories: '/api/menu/categories',
        orders: '/api/orders',
        statuses: '/api/orders/statuses',
        health: '/api/health',
      },
      realtime: { transport: 'socket.io', subscribe: 'order:subscribe' },
    },
  })
);

router.use('/menu', menuRoutes);
router.use('/orders', orderRoutes);

export default router;
