import { TIMELINE_STEPS, stepIndexOf, isCancelled } from '../../lib/orderStatus.js';
import { formatTime } from '../../lib/format.js';

/**
 * Vertical status timeline.
 *
 * Each step is rendered as done / current / pending from a single index, so
 * the visual state can never disagree with the order's actual status. The
 * whole list is an aria-live region: when the socket pushes a new status, a
 * screen reader announces it without the user having to hunt for the change.
 */
export function OrderStatusTimeline({ status, statusHistory = [] }) {
  const currentIndex = stepIndexOf(status);
  const cancelled = isCancelled(status);

  /** Timestamp of when the order entered a given status, if it ever did. */
  const timeFor = (stepStatus) =>
    statusHistory.find((entry) => entry.status === stepStatus)?.at;

  if (cancelled) {
    const cancelledAt = timeFor('CANCELLED');
    return (
      <div className="cancelled-banner" role="status">
        <span aria-hidden="true">🚫</span>
        <div>
          <strong>Order cancelled</strong>
          {cancelledAt ? <div>Cancelled at {formatTime(cancelledAt)}</div> : null}
        </div>
      </div>
    );
  }

  return (
    <ol className="timeline" aria-live="polite" aria-label="Order progress">
      {TIMELINE_STEPS.map((step, index) => {
        const state =
          index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'pending';
        const reachedAt = timeFor(step.status);

        return (
          <li key={step.status} className={`timeline__step timeline__step--${state}`}>
            <span className="timeline__marker" aria-hidden="true">
              {step.icon}
            </span>

            <div>
              <div className="timeline__label">
                {step.label}
                {state === 'current' ? <span className="visually-hidden"> — current status</span> : null}
                {state === 'done' ? <span className="visually-hidden"> — completed</span> : null}
              </div>
              <div className="timeline__description">{step.description}</div>
              {reachedAt ? <div className="timeline__time">{formatTime(reachedAt)}</div> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default OrderStatusTimeline;
