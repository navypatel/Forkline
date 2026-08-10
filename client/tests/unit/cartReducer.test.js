import { describe, it, expect } from 'vitest';
import {
  cartReducer,
  initialCartState,
  CART_ACTIONS,
  MAX_QUANTITY_PER_ITEM,
  selectItemCount,
  selectSubtotalMinor,
  selectIsEmpty,
  selectOrderItems,
} from '../../src/context/cartReducer.js';

const dish = (overrides = {}) => ({
  id: '65f000000000000000000001',
  name: 'Paneer Tikka',
  priceMinor: 32900,
  imageUrl: 'https://example.test/paneer.jpg',
  ...overrides,
});

const stateWith = (...lines) => ({ lines });

const add = (state, menuItem, quantity) =>
  cartReducer(state, { type: CART_ACTIONS.ADD, payload: { menuItem, quantity } });

describe('cartReducer', () => {
  describe('ADD', () => {
    it('adds a new line with a snapshot of the dish', () => {
      const state = add(initialCartState, dish());

      expect(state.lines).toEqual([
        {
          id: '65f000000000000000000001',
          name: 'Paneer Tikka',
          priceMinor: 32900,
          imageUrl: 'https://example.test/paneer.jpg',
          quantity: 1,
        },
      ]);
    });

    it('increments instead of creating a duplicate line', () => {
      // The API rejects two lines with the same menuItemId, so the cart must
      // never be able to produce that payload.
      const state = add(add(initialCartState, dish()), dish());

      expect(state.lines).toHaveLength(1);
      expect(state.lines[0].quantity).toBe(2);
    });

    it('honours an explicit quantity', () => {
      expect(add(initialCartState, dish(), 3).lines[0].quantity).toBe(3);
    });

    it('keeps the original snapshot when the catalogue price changes mid-session', () => {
      const first = add(initialCartState, dish());
      const second = add(first, dish({ priceMinor: 99900 }));

      expect(second.lines[0].priceMinor).toBe(32900);
    });

    it('ignores a payload without an id', () => {
      expect(add(initialCartState, { name: 'Ghost' })).toBe(initialCartState);
    });

    it('ignores a zero quantity', () => {
      expect(add(initialCartState, dish(), 0).lines).toHaveLength(0);
    });

    it('does not mutate the previous state', () => {
      const before = initialCartState;
      add(before, dish());
      expect(before.lines).toHaveLength(0);
    });
  });

  describe('quantity changes', () => {
    const seeded = stateWith({ ...dish(), quantity: 2 });

    it('increments', () => {
      const state = cartReducer(seeded, {
        type: CART_ACTIONS.INCREMENT,
        payload: { id: dish().id },
      });
      expect(state.lines[0].quantity).toBe(3);
    });

    it('decrements', () => {
      const state = cartReducer(seeded, {
        type: CART_ACTIONS.DECREMENT,
        payload: { id: dish().id },
      });
      expect(state.lines[0].quantity).toBe(1);
    });

    it('removes the line when a decrement reaches zero', () => {
      const one = stateWith({ ...dish(), quantity: 1 });
      const state = cartReducer(one, {
        type: CART_ACTIONS.DECREMENT,
        payload: { id: dish().id },
      });

      expect(state.lines).toHaveLength(0);
    });

    it('clamps at the per-item maximum', () => {
      const full = stateWith({ ...dish(), quantity: MAX_QUANTITY_PER_ITEM });
      const state = cartReducer(full, {
        type: CART_ACTIONS.INCREMENT,
        payload: { id: dish().id },
      });

      expect(state.lines[0].quantity).toBe(MAX_QUANTITY_PER_ITEM);
    });

    it('clamps a SET_QUANTITY above the maximum', () => {
      const state = cartReducer(seeded, {
        type: CART_ACTIONS.SET_QUANTITY,
        payload: { id: dish().id, quantity: 500 },
      });

      expect(state.lines[0].quantity).toBe(MAX_QUANTITY_PER_ITEM);
    });

    it('treats SET_QUANTITY 0 as a removal', () => {
      const state = cartReducer(seeded, {
        type: CART_ACTIONS.SET_QUANTITY,
        payload: { id: dish().id, quantity: 0 },
      });

      expect(state.lines).toHaveLength(0);
    });

    it('truncates a fractional quantity', () => {
      const state = cartReducer(seeded, {
        type: CART_ACTIONS.SET_QUANTITY,
        payload: { id: dish().id, quantity: 2.9 },
      });

      expect(state.lines[0].quantity).toBe(2);
    });

    it('ignores changes to an unknown id', () => {
      expect(
        cartReducer(seeded, { type: CART_ACTIONS.INCREMENT, payload: { id: 'nope' } })
      ).toBe(seeded);
    });
  });

  describe('REMOVE / CLEAR', () => {
    it('removes only the targeted line', () => {
      const state = stateWith(
        { ...dish(), quantity: 1 },
        { ...dish({ id: 'b', name: 'Naan' }), quantity: 2 }
      );

      const next = cartReducer(state, { type: CART_ACTIONS.REMOVE, payload: { id: 'b' } });

      expect(next.lines.map((line) => line.id)).toEqual([dish().id]);
    });

    it('empties the cart', () => {
      const state = stateWith({ ...dish(), quantity: 4 });
      expect(cartReducer(state, { type: CART_ACTIONS.CLEAR }).lines).toHaveLength(0);
    });
  });

  describe('HYDRATE', () => {
    it('restores a valid persisted cart', () => {
      const state = cartReducer(initialCartState, {
        type: CART_ACTIONS.HYDRATE,
        payload: { lines: [{ ...dish(), quantity: 3 }] },
      });

      expect(state.lines).toHaveLength(1);
      expect(state.lines[0].quantity).toBe(3);
    });

    it('drops malformed lines from tampered storage', () => {
      const state = cartReducer(initialCartState, {
        type: CART_ACTIONS.HYDRATE,
        payload: {
          lines: [
            { ...dish(), quantity: 2 },
            { id: 42, name: 'Bad id', priceMinor: 100, quantity: 1 },
            { id: 'x', name: 'No price', quantity: 1 },
            { id: 'y', name: 'NaN qty', priceMinor: 100, quantity: 'three' },
            { id: 'z', name: 'Zero qty', priceMinor: 100, quantity: 0 },
          ],
        },
      });

      expect(state.lines.map((line) => line.id)).toEqual([dish().id]);
    });

    it('clamps an inflated persisted quantity', () => {
      const state = cartReducer(initialCartState, {
        type: CART_ACTIONS.HYDRATE,
        payload: { lines: [{ ...dish(), quantity: 9999 }] },
      });

      expect(state.lines[0].quantity).toBe(MAX_QUANTITY_PER_ITEM);
    });

    it('survives a payload that is not an object', () => {
      expect(
        cartReducer(initialCartState, { type: CART_ACTIONS.HYDRATE, payload: 'garbage' }).lines
      ).toEqual([]);
    });
  });

  it('returns the same state for an unknown action', () => {
    expect(cartReducer(initialCartState, { type: 'NOPE' })).toBe(initialCartState);
  });
});

describe('cart selectors', () => {
  const state = stateWith(
    { ...dish(), quantity: 2 },
    { ...dish({ id: 'b', name: 'Naan', priceMinor: 5900 }), quantity: 3 }
  );

  it('counts every unit, not every line', () => {
    expect(selectItemCount(state)).toBe(5);
  });

  it('sums the subtotal in minor units', () => {
    // 2 × 32900 + 3 × 5900
    expect(selectSubtotalMinor(state)).toBe(83500);
  });

  it('reports emptiness', () => {
    expect(selectIsEmpty(initialCartState)).toBe(true);
    expect(selectIsEmpty(state)).toBe(false);
  });

  it('shapes the exact POST /api/orders payload', () => {
    expect(selectOrderItems(state)).toEqual([
      { menuItemId: dish().id, quantity: 2 },
      { menuItemId: 'b', quantity: 3 },
    ]);
  });
});
