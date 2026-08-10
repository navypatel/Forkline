import { Server } from 'socket.io';
import env from '../config/env.js';
import logger from '../utils/logger.js';
import { SOCKET_EVENTS, orderRoom, ORDERS_FEED_ROOM } from './events.js';

/**
 * Thin Socket.IO gateway.
 *
 * Deliberately dumb: it owns no business logic and never reads the database.
 * Services call `emitOrderEvent(...)`, this module fans out to the right room.
 * That keeps the domain layer testable without booting a socket server — in
 * tests `io` is simply never initialised and every emit becomes a no-op.
 */

let io = null;

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

/**
 * @param {import('http').Server} httpServer
 */
export function initRealtime(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.clientOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    // Long-poll fallback keeps tracking working behind restrictive proxies.
    transports: ['websocket', 'polling'],
    pingInterval: 25_000,
    pingTimeout: 20_000,
  });

  io.on('connection', (socket) => {
    logger.debug('Socket connected', { id: socket.id });

    socket.on(SOCKET_EVENTS.SUBSCRIBE_ORDER, (orderId) => {
      if (typeof orderId !== 'string' || !OBJECT_ID_PATTERN.test(orderId)) {
        socket.emit(SOCKET_EVENTS.ERROR, { message: 'A valid order id is required to subscribe' });
        return;
      }
      socket.join(orderRoom(orderId));
      socket.emit(SOCKET_EVENTS.SUBSCRIBED, { orderId });
      logger.debug('Socket subscribed to order', { id: socket.id, orderId });
    });

    socket.on(SOCKET_EVENTS.UNSUBSCRIBE_ORDER, (orderId) => {
      if (typeof orderId === 'string' && OBJECT_ID_PATTERN.test(orderId)) {
        socket.leave(orderRoom(orderId));
      }
    });

    socket.on('disconnect', (reason) => {
      logger.debug('Socket disconnected', { id: socket.id, reason });
    });
  });

  logger.info('Realtime gateway ready');
  return io;
}

/**
 * Broadcast an order event to that order's room and the global feed.
 * Silently does nothing when the gateway is not running (tests, CLI scripts).
 *
 * @param {string} event  one of SOCKET_EVENTS
 * @param {{ id?: string }} payload serialised order
 */
export function emitOrderEvent(event, payload) {
  if (!io || !payload?.id) return;
  io.to(orderRoom(payload.id)).emit(event, payload);
  io.to(ORDERS_FEED_ROOM).emit(event, payload);
}

export function getIo() {
  return io;
}

export async function closeRealtime() {
  if (!io) return;
  await io.close();
  io = null;
}

export default { initRealtime, emitOrderEvent, getIo, closeRealtime };
