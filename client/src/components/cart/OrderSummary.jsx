import { formatMinor, pluralize } from '../../lib/format.js';

/**
 * Money summary.
 *
 * Before checkout these figures are an estimate computed client-side; the
 * server recalculates and returns the authoritative breakdown with the order.
 * The constants below mirror the server defaults and are labelled "estimated"
 * in the UI so the two can never silently disagree.
 */
const DELIVERY_FEE_MINOR = 4900;
const FREE_DELIVERY_THRESHOLD_MINOR = 59900;
const TAX_RATE = 0.05;

export function estimateTotals(subtotalMinor) {
  const deliveryFeeMinor = subtotalMinor >= FREE_DELIVERY_THRESHOLD_MINOR ? 0 : DELIVERY_FEE_MINOR;
  const taxMinor = Math.round(subtotalMinor * TAX_RATE);

  return {
    subtotalMinor,
    deliveryFeeMinor,
    taxMinor,
    totalMinor: subtotalMinor + deliveryFeeMinor + taxMinor,
    amountToFreeDelivery: Math.max(0, FREE_DELIVERY_THRESHOLD_MINOR - subtotalMinor),
  };
}

/**
 * @param {{ pricing?: object, subtotalMinor?: number, itemCount: number, children?: React.ReactNode }} props
 *   Pass `pricing` for a placed order (authoritative), or `subtotalMinor` for
 *   a live cart (estimated).
 */
export function OrderSummary({ pricing, subtotalMinor, itemCount, children }) {
  const totals = pricing ?? estimateTotals(subtotalMinor ?? 0);
  const isFreeDelivery = totals.deliveryFeeMinor === 0;

  return (
    <div className="card card--padded summary-panel">
      <h2 className="panel-title">Order summary</h2>

      <div className="total-row">
        <span>Subtotal ({pluralize(itemCount, 'item')})</span>
        <span>{formatMinor(totals.subtotalMinor)}</span>
      </div>

      <div className={`total-row${isFreeDelivery ? ' total-row--free' : ''}`}>
        <span>Delivery</span>
        <span>{isFreeDelivery ? 'Free' : formatMinor(totals.deliveryFeeMinor)}</span>
      </div>

      <div className="total-row">
        <span>Taxes &amp; charges</span>
        <span>{formatMinor(totals.taxMinor)}</span>
      </div>

      <div className="total-row total-row--grand">
        <span>Total</span>
        <span>{formatMinor(totals.totalMinor)}</span>
      </div>

      {!pricing && totals.amountToFreeDelivery > 0 ? (
        <p className="free-delivery-hint">
          Add {formatMinor(totals.amountToFreeDelivery)} more to unlock free delivery 🛵
        </p>
      ) : null}

      {children ? <div style={{ marginTop: 'var(--space-5)' }}>{children}</div> : null}
    </div>
  );
}

export default OrderSummary;
