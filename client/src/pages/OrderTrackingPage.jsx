import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useOrderTracking } from '../hooks/useOrderTracking.js';
import { OrderStatusTimeline } from '../components/tracking/OrderStatusTimeline.jsx';
import { OrderSummary } from '../components/cart/OrderSummary.jsx';
import { Alert, EmptyState, Spinner } from '../components/ui/Primitives.jsx';
import { orderApi } from '../lib/api.js';
import { formatMinor, formatRelativeMinutes, formatTime } from '../lib/format.js';
import {
  STATUS_LABELS,
  isCancellable,
  isCancelled,
  isComplete,
  progressPercent,
} from '../lib/orderStatus.js';

/** Live order tracking for a single order. */
export function OrderTrackingPage() {
  const { orderId } = useParams();
  const { order, isLoading, error, isLive, setOrder, refresh } = useOrderTracking(orderId);

  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(null);

  const handleCancel = async () => {
    // eslint-disable-next-line no-alert -- a native confirm is proportionate
    // here; a custom modal would add ceremony without adding safety.
    if (!window.confirm('Cancel this order? This cannot be undone.')) return;

    setIsCancelling(true);
    setCancelError(null);

    try {
      const response = await orderApi.cancel(orderId, 'Cancelled by customer');
      setOrder(response.data);
    } catch (requestError) {
      setCancelError(requestError);
      // The kitchen may have moved on while the dialog was open — resync so the
      // screen shows the real state rather than a stale one.
      refresh();
    } finally {
      setIsCancelling(false);
    }
  };

  if (isLoading) {
    return (
      <div className="center-block">
        <Spinner label="Loading your order" />
        <p style={{ marginTop: 'var(--space-3)' }}>Loading your order…</p>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon={error.status === 404 ? '🔍' : '⚠️'}
        title={error.status === 404 ? 'Order not found' : 'Could not load this order'}
        action={
          <div className="row">
            <button type="button" className="btn btn--ghost" onClick={refresh}>
              Try again
            </button>
            <Link to="/" className="btn btn--primary">
              Back to menu
            </Link>
          </div>
        }
      >
        {error.status === 404
          ? 'We could not find an order with that reference. Check the link and try again.'
          : error.message}
      </EmptyState>
    );
  }

  if (!order) return null;

  const percent = progressPercent(order.status);
  const cancelled = isCancelled(order.status);
  const showEta = !isComplete(order.status) && order.estimatedDeliveryAt;

  return (
    <>
      <section className="tracking-hero">
        <div className="spread">
          <div>
            <div className="tracking-hero__reference">Order {order.reference}</div>
            <div style={{ opacity: 0.75, fontSize: 'var(--text-sm)' }}>
              Placed at {formatTime(order.placedAt)} · {STATUS_LABELS[order.status] ?? order.status}
            </div>
          </div>

          {/* Never claim "live" when the socket is down — say what is really
              happening so a stale screen is self-explanatory. */}
          <span className="live-pill" role="status">
            <span
              className={`live-dot${isLive ? '' : ' live-dot--offline'}`}
              aria-hidden="true"
            />
            {isLive ? 'Live' : 'Reconnecting'}
          </span>
        </div>

        {!cancelled ? (
          <>
            <div
              className="progress-track"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Delivery progress"
            >
              <div className="progress-fill" style={{ width: `${percent}%` }} />
            </div>

            <div className="tracking-hero__eta">
              {showEta
                ? `Arriving ${formatRelativeMinutes(order.estimatedDeliveryAt)} · ${formatTime(
                    order.estimatedDeliveryAt
                  )}`
                : 'Delivered — enjoy your meal 🎉'}
            </div>
          </>
        ) : null}
      </section>

      {cancelError ? (
        <div style={{ marginBottom: 'var(--space-4)' }}>
          <Alert variant="error" title="Could not cancel the order">
            {cancelError.message}
          </Alert>
        </div>
      ) : null}

      <div className="checkout-layout">
        <div className="stack">
          <div className="card card--padded">
            <h2 className="panel-title">Progress</h2>
            <OrderStatusTimeline status={order.status} statusHistory={order.statusHistory} />

            {isCancellable(order.status) ? (
              <button
                type="button"
                className="btn btn--danger btn--block"
                style={{ marginTop: 'var(--space-5)' }}
                onClick={handleCancel}
                disabled={isCancelling}
              >
                {isCancelling ? 'Cancelling…' : 'Cancel order'}
              </button>
            ) : null}
          </div>

          <div className="card card--padded">
            <h2 className="panel-title">Delivering to</h2>
            <address className="delivery-block">
              <strong>{order.delivery.name}</strong>
              <span>{order.delivery.phone}</span>
              <span>{order.delivery.address}</span>
              {order.delivery.city || order.delivery.postalCode ? (
                <span>
                  {[order.delivery.city, order.delivery.postalCode].filter(Boolean).join(' ')}
                </span>
              ) : null}
              {order.delivery.instructions ? (
                <span className="muted">“{order.delivery.instructions}”</span>
              ) : null}
            </address>
          </div>
        </div>

        <OrderSummary pricing={order.pricing} itemCount={order.itemCount}>
          <ul className="receipt-list">
            {order.items.map((item) => (
              <li key={item.menuItemId} className="total-row">
                <span>
                  {item.quantity} × {item.name}
                </span>
                <span>{formatMinor(item.lineTotalMinor)}</span>
              </li>
            ))}
          </ul>

          <Link
            to="/"
            className="btn btn--ghost btn--block"
            style={{ marginTop: 'var(--space-4)' }}
          >
            Order something else
          </Link>
        </OrderSummary>
      </div>
    </>
  );
}

export default OrderTrackingPage;
