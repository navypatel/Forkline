import { describe, it, expect } from 'vitest';
import {
  ORDER_STATUS,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  canTransition,
  isTerminalStatus,
  nextStatusInPipeline,
} from '../../src/constants/orderStatus.js';

/**
 * The state machine is the contract every other layer depends on, so it gets
 * tested directly rather than only through the API.
 */
describe('order status state machine', () => {
  it('exposes a label for every status', () => {
    for (const status of ORDER_STATUSES) {
      expect(ORDER_STATUS_LABELS[status]).toBeTruthy();
    }
  });

  describe('canTransition', () => {
    it.each([
      [ORDER_STATUS.RECEIVED, ORDER_STATUS.PREPARING],
      [ORDER_STATUS.RECEIVED, ORDER_STATUS.CANCELLED],
      [ORDER_STATUS.PREPARING, ORDER_STATUS.OUT_FOR_DELIVERY],
      [ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED],
      [ORDER_STATUS.OUT_FOR_DELIVERY, ORDER_STATUS.DELIVERED],
    ])('allows %s -> %s', (from, to) => {
      expect(canTransition(from, to)).toBe(true);
    });

    it.each([
      // No skipping ahead.
      [ORDER_STATUS.RECEIVED, ORDER_STATUS.OUT_FOR_DELIVERY],
      [ORDER_STATUS.RECEIVED, ORDER_STATUS.DELIVERED],
      // No going backwards.
      [ORDER_STATUS.PREPARING, ORDER_STATUS.RECEIVED],
      [ORDER_STATUS.DELIVERED, ORDER_STATUS.PREPARING],
      // Terminal means terminal.
      [ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED],
      [ORDER_STATUS.CANCELLED, ORDER_STATUS.PREPARING],
      // A courier on the road can no longer cancel.
      [ORDER_STATUS.OUT_FOR_DELIVERY, ORDER_STATUS.CANCELLED],
    ])('rejects %s -> %s', (from, to) => {
      expect(canTransition(from, to)).toBe(false);
    });

    it('rejects an unknown source status instead of throwing', () => {
      expect(canTransition('NOT_A_STATUS', ORDER_STATUS.PREPARING)).toBe(false);
    });
  });

  describe('isTerminalStatus', () => {
    it('treats DELIVERED and CANCELLED as terminal', () => {
      expect(isTerminalStatus(ORDER_STATUS.DELIVERED)).toBe(true);
      expect(isTerminalStatus(ORDER_STATUS.CANCELLED)).toBe(true);
    });

    it('treats in-flight statuses as non-terminal', () => {
      expect(isTerminalStatus(ORDER_STATUS.RECEIVED)).toBe(false);
      expect(isTerminalStatus(ORDER_STATUS.PREPARING)).toBe(false);
      expect(isTerminalStatus(ORDER_STATUS.OUT_FOR_DELIVERY)).toBe(false);
    });
  });

  describe('nextStatusInPipeline', () => {
    it('walks the happy path in order', () => {
      expect(nextStatusInPipeline(ORDER_STATUS.RECEIVED)).toBe(ORDER_STATUS.PREPARING);
      expect(nextStatusInPipeline(ORDER_STATUS.PREPARING)).toBe(ORDER_STATUS.OUT_FOR_DELIVERY);
      expect(nextStatusInPipeline(ORDER_STATUS.OUT_FOR_DELIVERY)).toBe(ORDER_STATUS.DELIVERED);
    });

    it('returns null at the end of the pipeline', () => {
      expect(nextStatusInPipeline(ORDER_STATUS.DELIVERED)).toBeNull();
    });

    it('returns null for CANCELLED, which is off the happy path', () => {
      expect(nextStatusInPipeline(ORDER_STATUS.CANCELLED)).toBeNull();
    });
  });
});
