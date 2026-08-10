import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import {
  cartReducer,
  initialCartState,
  CART_ACTIONS,
  selectItemCount,
  selectSubtotalMinor,
  selectIsEmpty,
  selectOrderItems,
} from './cartReducer.js';

const STORAGE_KEY = 'forkline.cart.v1';

const CartContext = createContext(null);

/** Reads persisted cart state; a corrupt value must never break boot. */
function readPersistedCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function CartProvider({ children }) {
  const [state, dispatch] = useReducer(cartReducer, initialCartState, (fallback) => {
    const persisted = readPersistedCart();
    return persisted ? cartReducer(fallback, { type: CART_ACTIONS.HYDRATE, payload: persisted }) : fallback;
  });

  // Survive a refresh mid-order — losing a cart on reload is the fastest way
  // to lose the sale.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Private browsing / quota exceeded — degrade to an in-memory cart.
    }
  }, [state]);

  const value = useMemo(
    () => ({
      lines: state.lines,
      itemCount: selectItemCount(state),
      subtotalMinor: selectSubtotalMinor(state),
      isEmpty: selectIsEmpty(state),
      orderItems: selectOrderItems(state),

      addItem: (menuItem, quantity = 1) =>
        dispatch({ type: CART_ACTIONS.ADD, payload: { menuItem, quantity } }),
      setQuantity: (id, quantity) =>
        dispatch({ type: CART_ACTIONS.SET_QUANTITY, payload: { id, quantity } }),
      increment: (id) => dispatch({ type: CART_ACTIONS.INCREMENT, payload: { id } }),
      decrement: (id) => dispatch({ type: CART_ACTIONS.DECREMENT, payload: { id } }),
      removeItem: (id) => dispatch({ type: CART_ACTIONS.REMOVE, payload: { id } }),
      clearCart: () => dispatch({ type: CART_ACTIONS.CLEAR }),

      quantityOf: (id) => state.lines.find((line) => line.id === id)?.quantity ?? 0,
    }),
    [state]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside a <CartProvider>');
  return context;
}

export default CartContext;
