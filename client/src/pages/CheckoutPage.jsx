import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { CheckoutForm } from '../components/checkout/CheckoutForm.jsx';
import { OrderSummary } from '../components/cart/OrderSummary.jsx';
import { Alert } from '../components/ui/Primitives.jsx';
import { orderApi } from '../lib/api.js';

/** Collects delivery details and places the order. */
export function CheckoutPage() {
  const navigate = useNavigate();
  const { lines, isEmpty, itemCount, subtotalMinor, orderItems, clearCart } = useCart();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [serverFieldErrors, setServerFieldErrors] = useState({});

  // Guard the route: an empty cart cannot be checked out.
  if (isEmpty && !isSubmitting) return <Navigate to="/cart" replace />;

  const handleSubmit = async (delivery) => {
    setIsSubmitting(true);
    setSubmitError(null);
    setServerFieldErrors({});

    try {
      const response = await orderApi.create({ items: orderItems, delivery });

      // Only clear the cart once the server has confirmed the order — if the
      // request fails the customer must not lose their basket.
      clearCart();
      navigate(`/orders/${response.data.id}`, { replace: true });
    } catch (error) {
      setSubmitError(error);
      setServerFieldErrors(error.fieldErrors ?? {});
      setIsSubmitting(false);

      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <>
      <div className="spread" style={{ marginBottom: 'var(--space-5)' }}>
        <h1 style={{ fontSize: 'var(--text-2xl)' }}>Checkout</h1>
        <Link to="/cart" className="link-button">
          ← Back to cart
        </Link>
      </div>

      {submitError ? (
        <div style={{ marginBottom: 'var(--space-4)' }}>
          <Alert variant="error" title="We could not place your order">
            {submitError.message}
          </Alert>
        </div>
      ) : null}

      <div className="checkout-layout">
        <CheckoutForm
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          serverErrors={serverFieldErrors}
        />

        <OrderSummary subtotalMinor={subtotalMinor} itemCount={itemCount}>
          <ul style={{ listStyle: 'none', fontSize: 'var(--text-sm)' }}>
            {lines.map((line) => (
              <li key={line.id} className="total-row">
                <span>
                  {line.quantity} × {line.name}
                </span>
              </li>
            ))}
          </ul>
        </OrderSummary>
      </div>
    </>
  );
}

export default CheckoutPage;
