import { describe, it, expect } from 'vitest';
import { calculatePricing, estimateDeliveryMinutes } from '../../src/services/pricing.service.js';

/**
 * Pricing is pure, so it can be tested exhaustively and instantly — no DB,
 * no HTTP. These are the tests that protect real money.
 */
describe('pricing.service — calculatePricing', () => {
  const options = {
    deliveryFeeMinor: 4900,
    freeDeliveryThresholdMinor: 59900,
    taxRate: 0.05,
    currency: 'INR',
  };

  it('multiplies unit price by quantity for a single line', () => {
    const result = calculatePricing([{ unitPriceMinor: 32900, quantity: 2 }], options);

    expect(result.subtotalMinor).toBe(65800);
    expect(result.lineTotals).toEqual([65800]);
  });

  it('sums multiple lines into the subtotal', () => {
    const result = calculatePricing(
      [
        { unitPriceMinor: 10000, quantity: 1 },
        { unitPriceMinor: 5000, quantity: 3 },
      ],
      options
    );

    expect(result.subtotalMinor).toBe(25000);
  });

  it('charges the delivery fee below the free-delivery threshold', () => {
    const result = calculatePricing([{ unitPriceMinor: 20000, quantity: 1 }], options);

    expect(result.deliveryFeeMinor).toBe(4900);
  });

  it('waives the delivery fee exactly AT the threshold (boundary)', () => {
    const result = calculatePricing([{ unitPriceMinor: 59900, quantity: 1 }], options);

    expect(result.deliveryFeeMinor).toBe(0);
  });

  it('still charges delivery one minor unit below the threshold', () => {
    const result = calculatePricing([{ unitPriceMinor: 59899, quantity: 1 }], options);

    expect(result.deliveryFeeMinor).toBe(4900);
  });

  it('applies tax to the food subtotal only, never to delivery', () => {
    const result = calculatePricing([{ unitPriceMinor: 20000, quantity: 1 }], options);

    expect(result.taxMinor).toBe(1000); // 5% of 20000, not of 24900
    expect(result.totalMinor).toBe(20000 + 4900 + 1000);
  });

  it('rounds tax half-up to a whole minor unit', () => {
    // 5% of 12345 = 617.25 -> 617
    expect(calculatePricing([{ unitPriceMinor: 12345, quantity: 1 }], options).taxMinor).toBe(617);
    // 5% of 12350 = 617.5 -> 618
    expect(calculatePricing([{ unitPriceMinor: 12350, quantity: 1 }], options).taxMinor).toBe(618);
  });

  it('always returns integer amounts (no floating-point drift)', () => {
    const result = calculatePricing(
      [
        { unitPriceMinor: 3333, quantity: 3 },
        { unitPriceMinor: 1111, quantity: 7 },
      ],
      options
    );

    for (const amount of [
      result.subtotalMinor,
      result.deliveryFeeMinor,
      result.taxMinor,
      result.totalMinor,
    ]) {
      expect(Number.isInteger(amount)).toBe(true);
    }
  });

  it('handles an empty basket without producing NaN', () => {
    const result = calculatePricing([], options);

    expect(result.subtotalMinor).toBe(0);
    expect(result.taxMinor).toBe(0);
    expect(result.totalMinor).toBe(4900); // delivery still applies to an empty basket
  });

  it('supports a zero tax rate', () => {
    const result = calculatePricing([{ unitPriceMinor: 10000, quantity: 1 }], {
      ...options,
      taxRate: 0,
    });

    expect(result.taxMinor).toBe(0);
    expect(result.totalMinor).toBe(14900);
  });

  it('echoes the configured currency', () => {
    expect(calculatePricing([], { ...options, currency: 'USD' }).currency).toBe('USD');
  });
});

describe('pricing.service — estimateDeliveryMinutes', () => {
  it('uses the slowest dish, since dishes cook in parallel', () => {
    expect(estimateDeliveryMinutes([10, 28, 15], 15)).toBe(43);
  });

  it('falls back to a sane default for an empty order', () => {
    expect(estimateDeliveryMinutes([], 15)).toBe(35);
  });

  it('honours a custom delivery buffer', () => {
    expect(estimateDeliveryMinutes([20], 30)).toBe(50);
  });
});
