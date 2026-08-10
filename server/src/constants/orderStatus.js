/**
 * Order lifecycle, expressed as an explicit state machine.
 *
 * Keeping the transition table in one place means the REST endpoint, the
 * background simulator and the tests all agree on what "valid" means — there
 * is no second, subtly different copy of the rules anywhere else.
 */

export const ORDER_STATUS = Object.freeze({
  RECEIVED: 'ORDER_RECEIVED',
  PREPARING: 'PREPARING',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
});

export const ORDER_STATUSES = Object.freeze(Object.values(ORDER_STATUS));

/** Human-friendly copy, reused by the API and mirrored in the UI. */
export const ORDER_STATUS_LABELS = Object.freeze({
  [ORDER_STATUS.RECEIVED]: 'Order Received',
  [ORDER_STATUS.PREPARING]: 'Preparing',
  [ORDER_STATUS.OUT_FOR_DELIVERY]: 'Out for Delivery',
  [ORDER_STATUS.DELIVERED]: 'Delivered',
  [ORDER_STATUS.CANCELLED]: 'Cancelled',
});

/** Which statuses may follow a given status. */
export const STATUS_TRANSITIONS = Object.freeze({
  [ORDER_STATUS.RECEIVED]: [ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PREPARING]: [ORDER_STATUS.OUT_FOR_DELIVERY, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.OUT_FOR_DELIVERY]: [ORDER_STATUS.DELIVERED],
  [ORDER_STATUS.DELIVERED]: [],
  [ORDER_STATUS.CANCELLED]: [],
});

/** The happy path the background simulator walks an order through. */
export const PROGRESSION_PIPELINE = Object.freeze([
  ORDER_STATUS.RECEIVED,
  ORDER_STATUS.PREPARING,
  ORDER_STATUS.OUT_FOR_DELIVERY,
  ORDER_STATUS.DELIVERED,
]);

export const TERMINAL_STATUSES = Object.freeze([ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED]);

export const isTerminalStatus = (status) => TERMINAL_STATUSES.includes(status);

/**
 * @param {string} from
 * @param {string} to
 * @returns {boolean}
 */
export const canTransition = (from, to) => (STATUS_TRANSITIONS[from] ?? []).includes(to);

/** Next status on the happy path, or `null` if the order is finished. */
export const nextStatusInPipeline = (current) => {
  const index = PROGRESSION_PIPELINE.indexOf(current);
  if (index === -1 || index === PROGRESSION_PIPELINE.length - 1) return null;
  return PROGRESSION_PIPELINE[index + 1];
};

export default ORDER_STATUS;
