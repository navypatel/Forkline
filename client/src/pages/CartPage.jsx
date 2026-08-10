import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { CartLine } from '../components/cart/CartLine.jsx';
import { OrderSummary } from '../components/cart/OrderSummary.jsx';
import { EmptyState } from '../components/ui/Primitives.jsx';

/** Review and adjust the cart before checkout. */
export function CartPage() {
  const navigate = useNavigate();
  const { lines, isEmpty, itemCount, subtotalMinor, increment, decrement, removeItem, clearCart } =
    useCart();

  if (isEmpty) {
    return (
      <EmptyState
        icon="🛒"
        title="Your cart is empty"
        action={
          <Link to="/" className="btn btn--primary">
            Browse the menu
          </Link>
        }
      >
        Add a dish or two and they will show up here.
      </EmptyState>
    );
  }

  return (
    <>
      <div className="spread" style={{ marginBottom: 'var(--space-5)' }}>
        <h1 style={{ fontSize: 'var(--text-2xl)' }}>Your cart</h1>
        <button type="button" className="link-button" onClick={clearCart}>
          Clear cart
        </button>
      </div>

      <div className="checkout-layout">
        <div className="card card--padded">
          {lines.map((line) => (
            <CartLine
              key={line.id}
              line={line}
              onIncrement={increment}
              onDecrement={decrement}
              onRemove={removeItem}
            />
          ))}
        </div>

        <OrderSummary subtotalMinor={subtotalMinor} itemCount={itemCount}>
          <button
            type="button"
            className="btn btn--primary btn--lg btn--block"
            onClick={() => navigate('/checkout')}
          >
            Proceed to checkout
          </button>
          <Link
            to="/"
            className="btn btn--ghost btn--block"
            style={{ marginTop: 'var(--space-3)' }}
          >
            Add more items
          </Link>
        </OrderSummary>
      </div>
    </>
  );
}

export default CartPage;
