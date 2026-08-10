/**
 * Cart state as a pure reducer.
 *
 * Keeping the rules (merge duplicates, clamp quantity, drop at zero) out of the
 * React component means they can be tested as plain data in and data out — no
 * rendering, no mocking — and reused by any future consumer.
 */

export const MAX_QUANTITY_PER_ITEM = 20; // mirrors the server's per-line cap

export const CART_ACTIONS = Object.freeze({
  ADD: 'ADD',
  SET_QUANTITY: 'SET_QUANTITY',
  INCREMENT: 'INCREMENT',
  DECREMENT: 'DECREMENT',
  REMOVE: 'REMOVE',
  CLEAR: 'CLEAR',
  HYDRATE: 'HYDRATE',
});

export const initialCartState = { lines: [] };

const clamp = (quantity) => Math.min(MAX_QUANTITY_PER_ITEM, Math.max(0, Math.trunc(quantity)));

/** Snapshot only the fields the cart needs — a stale full menu item is a trap. */
const toLine = (menuItem, quantity) => ({
  id: menuItem.id,
  name: menuItem.name,
  priceMinor: menuItem.priceMinor,
  imageUrl: menuItem.imageUrl,
  quantity,
});

function withQuantity(state, id, nextQuantity) {
  const quantity = clamp(nextQuantity);

  // Quantity 0 means "remove" — no empty lines are ever kept.
  if (quantity === 0) {
    return { ...state, lines: state.lines.filter((line) => line.id !== id) };
  }

  return {
    ...state,
    lines: state.lines.map((line) => (line.id === id ? { ...line, quantity } : line)),
  };
}

export function cartReducer(state, action) {
  switch (action.type) {
    case CART_ACTIONS.ADD: {
      const { menuItem, quantity = 1 } = action.payload;
      if (!menuItem?.id) return state;

      const existing = state.lines.find((line) => line.id === menuItem.id);

      // Adding an item already in the cart increments it rather than creating a
      // second line — the server rejects duplicate lines outright.
      if (existing) {
        return withQuantity(state, menuItem.id, existing.quantity + quantity);
      }

      const clamped = clamp(quantity);
      if (clamped === 0) return state;

      return { ...state, lines: [...state.lines, toLine(menuItem, clamped)] };
    }

    case CART_ACTIONS.SET_QUANTITY:
      return withQuantity(state, action.payload.id, action.payload.quantity);

    case CART_ACTIONS.INCREMENT: {
      const line = state.lines.find((entry) => entry.id === action.payload.id);
      if (!line) return state;
      return withQuantity(state, line.id, line.quantity + 1);
    }

    case CART_ACTIONS.DECREMENT: {
      const line = state.lines.find((entry) => entry.id === action.payload.id);
      if (!line) return state;
      return withQuantity(state, line.id, line.quantity - 1);
    }

    case CART_ACTIONS.REMOVE:
      return { ...state, lines: state.lines.filter((line) => line.id !== action.payload.id) };

    case CART_ACTIONS.CLEAR:
      return initialCartState;

    case CART_ACTIONS.HYDRATE: {
      // Anything read back from localStorage is untrusted: it may be from an
      // older release, hand-edited, or corrupt.
      const lines = Array.isArray(action.payload?.lines) ? action.payload.lines : [];
      return {
        ...state,
        lines: lines
          .filter(
            (line) =>
              typeof line?.id === 'string' &&
              typeof line?.name === 'string' &&
              Number.isFinite(line?.priceMinor) &&
              Number.isFinite(line?.quantity)
          )
          .map((line) => ({ ...line, quantity: clamp(line.quantity) }))
          .filter((line) => line.quantity > 0),
      };
    }

    default:
      return state;
  }
}

// --- Derived values (selectors) -------------------------------------------

export const selectItemCount = (state) =>
  state.lines.reduce((total, line) => total + line.quantity, 0);

/**
 * Indicative subtotal for the cart badge. The authoritative total — including
 * delivery and tax — is always the one returned by the server at checkout.
 */
export const selectSubtotalMinor = (state) =>
  state.lines.reduce((total, line) => total + line.priceMinor * line.quantity, 0);

export const selectIsEmpty = (state) => state.lines.length === 0;

/** Shapes the cart into the exact payload POST /api/orders expects. */
export const selectOrderItems = (state) =>
  state.lines.map((line) => ({ menuItemId: line.id, quantity: line.quantity }));

export default cartReducer;
