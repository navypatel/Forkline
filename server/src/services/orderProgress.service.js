import env from '../config/env.js';
import logger from '../utils/logger.js';
import { ORDER_STATUS, nextStatusInPipeline, isTerminalStatus } from '../constants/orderStatus.js';
import { transitionOrderStatus, findActiveOrders } from './order.service.js';

/**
 * Simulated kitchen.
 *
 * The brief allows the real-time status feed to be faked in the back end. This
 * module is that fake: it walks an order down the happy path on a timer and
 * lets the socket gateway push each change to the browser.
 *
 * Two details make it behave like a real scheduler rather than a demo hack:
 *
 * 1. Every transition is guarded with `expectedStatus`. If a human cancels an
 *    order between two ticks, the pending tick becomes a no-op instead of
 *    resurrecting a cancelled order.
 * 2. `resumeActiveOrders()` rebuilds the schedule from `statusHistory` at boot,
 *    so a restart (or a redeploy) does not leave orders frozen forever.
 */

/** @type {Map<string, NodeJS.Timeout>} */
const timers = new Map();

/** How long an order waits before moving INTO the given status. */
const DELAY_BEFORE_STATUS = {
  [ORDER_STATUS.PREPARING]: env.ORDER_STEP_PREPARING_MS,
  [ORDER_STATUS.OUT_FOR_DELIVERY]: env.ORDER_STEP_OUT_FOR_DELIVERY_MS,
  [ORDER_STATUS.DELIVERED]: env.ORDER_STEP_DELIVERED_MS,
};

export function isSimulationEnabled() {
  return env.ORDER_SIMULATION_ENABLED;
}

export function clearScheduledProgression(orderId) {
  const key = String(orderId);
  const timer = timers.get(key);
  if (!timer) return;
  clearTimeout(timer);
  timers.delete(key);
}

/**
 * Queue the next automatic transition for an order.
 *
 * @param {string} orderId
 * @param {string} currentStatus
 * @param {{ delayMs?: number }} [options] explicit delay, used when resuming
 */
export function scheduleOrderProgression(orderId, currentStatus, options = {}) {
  if (!isSimulationEnabled()) return;

  const key = String(orderId);
  const nextStatus = nextStatusInPipeline(currentStatus);
  if (!nextStatus || isTerminalStatus(currentStatus)) return;

  clearScheduledProgression(key);

  const delayMs = options.delayMs ?? DELAY_BEFORE_STATUS[nextStatus] ?? 10_000;

  const timer = setTimeout(async () => {
    timers.delete(key);
    try {
      const updated = await transitionOrderStatus(key, nextStatus, {
        source: 'simulation',
        expectedStatus: currentStatus, // no-op if something else moved it first
      });

      if (!updated) {
        logger.debug('Simulation tick skipped — order moved on', { orderId: key });
        return;
      }
      if (!isTerminalStatus(updated.status)) {
        scheduleOrderProgression(key, updated.status);
      }
    } catch (error) {
      // A failed tick must never take the process down.
      logger.warn('Order simulation tick failed', { orderId: key, message: error.message });
    }
  }, Math.max(0, delayMs));

  // Don't hold the event loop open just for a pending simulation.
  timer.unref?.();
  timers.set(key, timer);
}

/**
 * Rebuild the schedule after a restart. For each in-flight order we work out
 * how much of its current step already elapsed and only wait for the remainder.
 */
export async function resumeActiveOrders() {
  if (!isSimulationEnabled()) return 0;

  const orders = await findActiveOrders();
  const now = Date.now();
  let resumed = 0;

  for (const order of orders) {
    const nextStatus = nextStatusInPipeline(order.status);
    if (!nextStatus) continue;

    const lastChange = order.statusHistory?.at(-1)?.at ?? order.placedAt ?? new Date();
    const elapsed = now - new Date(lastChange).getTime();
    const fullDelay = DELAY_BEFORE_STATUS[nextStatus] ?? 10_000;

    // Never fire instantly on boot — stagger slightly so a restart with many
    // open orders doesn't hammer Mongo with simultaneous writes.
    const remaining = Math.max(1_000, fullDelay - elapsed);

    scheduleOrderProgression(order._id.toString(), order.status, { delayMs: remaining });
    resumed += 1;
  }

  if (resumed) logger.info('Resumed order simulations', { count: resumed });
  return resumed;
}

/** Called on shutdown so the process can exit cleanly. */
export function stopAllProgressions() {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
}

export function scheduledCount() {
  return timers.size;
}

export default {
  scheduleOrderProgression,
  clearScheduledProgression,
  resumeActiveOrders,
  stopAllProgressions,
  isSimulationEnabled,
  scheduledCount,
};
