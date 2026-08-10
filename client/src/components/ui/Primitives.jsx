/**
 * Small presentational primitives shared across pages.
 * Grouped in one file because each is a handful of lines and they are always
 * imported together.
 */

export function Spinner({ label = 'Loading' }) {
  return <span className="spinner" role="status" aria-label={label} />;
}

export function Alert({ variant = 'error', title, children }) {
  const icon = { error: '⚠️', info: 'ℹ️', success: '✅' }[variant] ?? 'ℹ️';

  return (
    <div className={`alert alert--${variant}`} role={variant === 'error' ? 'alert' : 'status'}>
      <span aria-hidden="true">{icon}</span>
      <div>
        {title ? <strong>{title}</strong> : null}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({ icon = '🍽️', title, children, action }) {
  return (
    <div className="empty-state">
      <span className="empty-state__icon" aria-hidden="true">
        {icon}
      </span>
      <h2 className="empty-state__title">{title}</h2>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  );
}

export function SkeletonGrid({ count = 8 }) {
  return (
    <div className="menu-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="skeleton skeleton-card" />
      ))}
    </div>
  );
}

/**
 * Quantity control.
 *
 * The value is announced via aria-live so screen-reader users hear the change
 * without the buttons losing focus.
 */
export function QuantityStepper({ value, onIncrement, onDecrement, max = 20, label = 'quantity' }) {
  return (
    <div className="stepper">
      <button
        type="button"
        className="stepper__button"
        onClick={onDecrement}
        aria-label={`Decrease ${label}`}
      >
        −
      </button>
      <span className="stepper__value" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="stepper__button"
        onClick={onIncrement}
        disabled={value >= max}
        aria-label={`Increase ${label}`}
      >
        +
      </button>
    </div>
  );
}

export default { Spinner, Alert, EmptyState, SkeletonGrid, QuantityStepper };
