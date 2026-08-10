/**
 * Client mirror of the server's order lifecycle (server:
 * src/constants/orderStatus.js).
 *
 * The duplication is deliberate and one-directional: the UI needs the step
 * order, icons and copy to render a timeline without waiting on a round trip.
 * The server remains the only authority on whether a transition is legal — the
 * client never decides, it only displays.
 */

export const ORDER_STATUS = Object.freeze({
  RECEIVED: 'ORDER_RECEIVED',
  PREPARING: 'PREPARING',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
});

/** The four visible timeline steps. CANCELLED is rendered separately. */
export const TIMELINE_STEPS = Object.freeze([
  {
    status: ORDER_STATUS.RECEIVED,
    label: 'Order Received',
    description: 'The restaurant has your order',
    icon: '🧾',
  },
  {
    status: ORDER_STATUS.PREPARING,
    label: 'Preparing',
    description: 'Your food is being cooked',
    icon: '🍳',
  },
  {
    status: ORDER_STATUS.OUT_FOR_DELIVERY,
    label: 'Out for Delivery',
    description: 'On the way to your address',
    icon: '🛵',
  },
  {
    status: ORDER_STATUS.DELIVERED,
    label: 'Delivered',
    description: 'Enjoy your meal',
    icon: '✅',
  },
]);

export const STATUS_LABELS = Object.freeze({
  [ORDER_STATUS.RECEIVED]: 'Order Received',
  [ORDER_STATUS.PREPARING]: 'Preparing',
  [ORDER_STATUS.OUT_FOR_DELIVERY]: 'Out for Delivery',
  [ORDER_STATUS.DELIVERED]: 'Delivered',
  [ORDER_STATUS.CANCELLED]: 'Cancelled',
});

export const isCancelled = (status) => status === ORDER_STATUS.CANCELLED;

export const isComplete = (status) =>
  status === ORDER_STATUS.DELIVERED || status === ORDER_STATUS.CANCELLED;

/** Index of the current step, or -1 when cancelled/unknown. */
export const stepIndexOf = (status) =>
  TIMELINE_STEPS.findIndex((step) => step.status === status);

/** Cancelling is only offered while the order is still at the restaurant. */
export const isCancellable = (status) =>
  status === ORDER_STATUS.RECEIVED || status === ORDER_STATUS.PREPARING;

/** Editing closes as soon as the kitchen starts. */
export const isEditable = (status) => status === ORDER_STATUS.RECEIVED;

/** 0 → 100, for the progress bar. */
export function progressPercent(status) {
  if (isCancelled(status)) return 0;
  const index = stepIndexOf(status);
  if (index <= 0) return 0;
  return Math.round((index / (TIMELINE_STEPS.length - 1)) * 100);
}

export default ORDER_STATUS;
