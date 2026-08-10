import { describe, it, expect } from 'vitest';
import { validateCheckout, validateField, toDeliveryPayload } from '../../src/lib/validation.js';
import {
  progressPercent,
  stepIndexOf,
  isCancellable,
  isComplete,
  isCancelled,
  ORDER_STATUS,
} from '../../src/lib/orderStatus.js';
import { estimateTotals } from '../../src/components/cart/OrderSummary.jsx';

const validForm = {
  name: 'Aarav Sharma',
  phone: '+91 98765 43210',
  address: '12 Bandra Hill Road, Mumbai',
  city: '',
  postalCode: '',
  instructions: '',
};

describe('checkout validation', () => {
  it('accepts a complete, valid form', () => {
    expect(validateCheckout(validForm)).toEqual({ isValid: true, errors: {} });
  });

  it.each([
    ['name', '', 'Please enter your name'],
    ['name', 'A', 'Name must be at least 2 characters'],
    ['phone', '', 'Please enter a phone number'],
    ['phone', 'call me', 'Enter a valid phone number'],
    ['phone', '12345', 'Enter a valid phone number'],
    ['address', '', 'Please enter a delivery address'],
    ['address', 'Flat 2', 'Address must be at least 10 characters'],
  ])('rejects %s = "%s"', (field, value, message) => {
    expect(validateField(field, value)).toBe(message);
  });

  it.each(['+91 98765 43210', '(555) 010-1234', '9876543210', '+1-555-010-1234'])(
    'accepts the real-world phone format %s',
    (phone) => {
      expect(validateField('phone', phone)).toBeNull();
    }
  );

  it('rejects a phone number with too many digits', () => {
    expect(validateField('phone', '+1 2345 6789 0123 4567')).toBe(
      'Phone number cannot contain more than 15 digits'
    );
  });

  it('treats whitespace-only input as missing', () => {
    expect(validateField('name', '   ')).toBe('Please enter your name');
  });

  it('reports every invalid field at once', () => {
    const { isValid, errors } = validateCheckout({ name: '', phone: '', address: '' });

    expect(isValid).toBe(false);
    expect(Object.keys(errors)).toEqual(['name', 'phone', 'address']);
  });

  it('leaves optional fields alone when they are empty', () => {
    expect(validateField('city', '')).toBeNull();
    expect(validateField('postalCode', '')).toBeNull();
    expect(validateField('instructions', '')).toBeNull();
  });

  it('enforces the length caps on optional fields', () => {
    expect(validateField('instructions', 'x'.repeat(201))).toMatch(/200 characters/);
    expect(validateField('city', 'x'.repeat(81))).toMatch(/80 characters/);
  });

  it('ignores an unknown field rather than throwing', () => {
    expect(validateField('nickname', 'anything')).toBeNull();
  });
});

describe('toDeliveryPayload', () => {
  it('trims the required fields', () => {
    const payload = toDeliveryPayload({ ...validForm, name: '  Aarav Sharma  ' });
    expect(payload.name).toBe('Aarav Sharma');
  });

  it('omits blank optional fields instead of sending empty strings', () => {
    expect(toDeliveryPayload(validForm)).toEqual({
      name: 'Aarav Sharma',
      phone: '+91 98765 43210',
      address: '12 Bandra Hill Road, Mumbai',
    });
  });

  it('includes optional fields that were filled in', () => {
    const payload = toDeliveryPayload({ ...validForm, city: ' Mumbai ', postalCode: '400050' });

    expect(payload.city).toBe('Mumbai');
    expect(payload.postalCode).toBe('400050');
  });
});

describe('order status helpers', () => {
  it('maps each status to its timeline index', () => {
    expect(stepIndexOf(ORDER_STATUS.RECEIVED)).toBe(0);
    expect(stepIndexOf(ORDER_STATUS.DELIVERED)).toBe(3);
    expect(stepIndexOf(ORDER_STATUS.CANCELLED)).toBe(-1);
  });

  it('reports progress across the lifecycle', () => {
    expect(progressPercent(ORDER_STATUS.RECEIVED)).toBe(0);
    expect(progressPercent(ORDER_STATUS.PREPARING)).toBe(33);
    expect(progressPercent(ORDER_STATUS.OUT_FOR_DELIVERY)).toBe(67);
    expect(progressPercent(ORDER_STATUS.DELIVERED)).toBe(100);
    expect(progressPercent(ORDER_STATUS.CANCELLED)).toBe(0);
  });

  it('only offers cancellation before the food leaves the kitchen', () => {
    expect(isCancellable(ORDER_STATUS.RECEIVED)).toBe(true);
    expect(isCancellable(ORDER_STATUS.PREPARING)).toBe(true);
    expect(isCancellable(ORDER_STATUS.OUT_FOR_DELIVERY)).toBe(false);
    expect(isCancellable(ORDER_STATUS.DELIVERED)).toBe(false);
  });

  it('treats delivered and cancelled as terminal', () => {
    expect(isComplete(ORDER_STATUS.DELIVERED)).toBe(true);
    expect(isComplete(ORDER_STATUS.CANCELLED)).toBe(true);
    expect(isComplete(ORDER_STATUS.PREPARING)).toBe(false);
    expect(isCancelled(ORDER_STATUS.CANCELLED)).toBe(true);
  });
});

describe('estimateTotals', () => {
  it('adds the delivery fee below the free-delivery threshold', () => {
    // 50000 + 4900 delivery + 2500 tax (5% of food only)
    expect(estimateTotals(50000)).toMatchObject({
      deliveryFeeMinor: 4900,
      taxMinor: 2500,
      totalMinor: 57400,
    });
  });

  it('waives delivery exactly at the threshold', () => {
    expect(estimateTotals(59900).deliveryFeeMinor).toBe(0);
    expect(estimateTotals(59899).deliveryFeeMinor).toBe(4900);
  });

  it('reports how much more is needed for free delivery', () => {
    expect(estimateTotals(50000).amountToFreeDelivery).toBe(9900);
    expect(estimateTotals(60000).amountToFreeDelivery).toBe(0);
  });

  it('never taxes the delivery fee', () => {
    const totals = estimateTotals(10000);
    expect(totals.taxMinor).toBe(500);
    expect(totals.totalMinor).toBe(10000 + 4900 + 500);
  });

  it('rounds tax to whole minor units', () => {
    // 5% of 3333 = 166.65 -> 167, never a fractional paisa.
    expect(Number.isInteger(estimateTotals(3333).taxMinor)).toBe(true);
    expect(estimateTotals(3333).taxMinor).toBe(167);
  });

  it('handles an empty cart', () => {
    expect(estimateTotals(0)).toMatchObject({ subtotalMinor: 0, taxMinor: 0 });
  });
});
