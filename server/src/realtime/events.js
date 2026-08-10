/** Socket.IO event names, kept in one place and mirrored in the client. */
export const SOCKET_EVENTS = Object.freeze({
  // client -> server
  SUBSCRIBE_ORDER: 'order:subscribe',
  UNSUBSCRIBE_ORDER: 'order:unsubscribe',

  // server -> client
  ORDER_CREATED: 'order:created',
  ORDER_STATUS_CHANGED: 'order:status',
  ORDER_UPDATED: 'order:updated',
  SUBSCRIBED: 'order:subscribed',
  ERROR: 'realtime:error',
});

/** Per-order room, so a customer only receives their own order's traffic. */
export const orderRoom = (orderId) => `order:${orderId}`;

/** Firehose room for an ops/kitchen dashboard. */
export const ORDERS_FEED_ROOM = 'orders:feed';

export default SOCKET_EVENTS;
