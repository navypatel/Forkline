import env from '../config/env.js';
import { percentOf, sumMinor } from '../utils/money.js';

/**
 * Pure pricing engine — no database, no I/O, fully deterministic.
 *
 * Keeping this a pure function is what makes the money rules cheap to test
 * exhaustively (see tests/unit/pricing.test.js) and impossible for a client
 * to influence: the browser sends quantities, never amounts.
 */

/**
 * @typedef {{ unitPriceMinor: number, quantity: number }} PriceableLine
 */

/**
 * @param {PriceableLine[]} lines
 * @param {{ deliveryFeeMinor?: number, freeDeliveryThresholdMinor?: number, taxRate?: number, currency?: string }} [overrides]
 */
export function calculatePricing(lines, overrides = {}) {
  const {
    deliveryFeeMinor = env.DELIVERY_FEE_MINOR,
    freeDeliveryThresholdMinor = env.FREE_DELIVERY_THRESHOLD_MINOR,
    taxRate = env.TAX_RATE,
    currency = env.CURRENCY,
  } = overrides;

  const lineTotals = lines.map((line) => line.unitPriceMinor * line.quantity);
  const subtotalMinor = sumMinor(lineTotals);

  // Delivery is free once the basket clears the threshold — a common
  // real-world rule, and a good edge case to pin down in tests.
  const appliedDeliveryFee = subtotalMinor >= freeDeliveryThresholdMinor ? 0 : deliveryFeeMinor;

  // Tax applies to food only, not to the delivery fee.
  const taxMinor = percentOf(subtotalMinor, taxRate);
  const totalMinor = subtotalMinor + appliedDeliveryFee + taxMinor;

  return {
    subtotalMinor,
    deliveryFeeMinor: appliedDeliveryFee,
    taxMinor,
    totalMinor,
    currency,
    lineTotals,
  };
}

/**
 * Rough ETA: the slowest dish sets the kitchen time (dishes cook in parallel),
 * plus a flat delivery allowance.
 *
 * @param {number[]} preparationMinutesList
 * @param {number} [deliveryBufferMinutes]
 */
export function estimateDeliveryMinutes(preparationMinutesList, deliveryBufferMinutes = 15) {
  const slowestPrep = preparationMinutesList.length ? Math.max(...preparationMinutesList) : 20;
  return slowestPrep + deliveryBufferMinutes;
}

export default { calculatePricing, estimateDeliveryMinutes };
