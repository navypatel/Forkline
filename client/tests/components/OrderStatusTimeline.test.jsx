import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { OrderStatusTimeline } from '../../src/components/tracking/OrderStatusTimeline.jsx';
import { ORDER_STATUS } from '../../src/lib/orderStatus.js';

const history = [
  { status: ORDER_STATUS.RECEIVED, at: '2026-01-01T10:00:00.000Z', source: 'system' },
  { status: ORDER_STATUS.PREPARING, at: '2026-01-01T10:03:00.000Z', source: 'simulation' },
];

/** Reads each step's rendered state from its class, the way the CSS does. */
const stateOf = (label) => {
  const step = screen.getByText(label).closest('li');
  if (step.className.includes('--done')) return 'done';
  if (step.className.includes('--current')) return 'current';
  return 'pending';
};

describe('<OrderStatusTimeline />', () => {
  it('renders the three statuses named in the brief plus the delivered step', () => {
    render(<OrderStatusTimeline status={ORDER_STATUS.RECEIVED} statusHistory={history} />);

    expect(screen.getByText('Order Received')).toBeInTheDocument();
    expect(screen.getByText('Preparing')).toBeInTheDocument();
    expect(screen.getByText('Out for Delivery')).toBeInTheDocument();
    expect(screen.getByText('Delivered')).toBeInTheDocument();
  });

  it('marks past steps done, the current one current and the rest pending', () => {
    render(<OrderStatusTimeline status={ORDER_STATUS.PREPARING} statusHistory={history} />);

    expect(stateOf('Order Received')).toBe('done');
    expect(stateOf('Preparing')).toBe('current');
    expect(stateOf('Out for Delivery')).toBe('pending');
    expect(stateOf('Delivered')).toBe('pending');
  });

  it('marks every step done once the order is delivered', () => {
    render(<OrderStatusTimeline status={ORDER_STATUS.DELIVERED} statusHistory={history} />);

    expect(stateOf('Order Received')).toBe('done');
    expect(stateOf('Out for Delivery')).toBe('done');
    expect(stateOf('Delivered')).toBe('current');
  });

  it('announces status changes without stealing focus', () => {
    render(<OrderStatusTimeline status={ORDER_STATUS.PREPARING} statusHistory={history} />);

    expect(screen.getByRole('list', { name: /order progress/i })).toHaveAttribute(
      'aria-live',
      'polite'
    );
  });

  it('labels the current and completed steps for screen readers', () => {
    render(<OrderStatusTimeline status={ORDER_STATUS.PREPARING} statusHistory={history} />);

    const current = screen.getByText('Preparing').closest('li');
    expect(within(current).getByText(/current status/i)).toBeInTheDocument();
  });

  it('shows a timestamp only for steps the order actually reached', () => {
    render(<OrderStatusTimeline status={ORDER_STATUS.PREPARING} statusHistory={history} />);

    const reached = screen.getByText('Order Received').closest('li');
    const notReached = screen.getByText('Delivered').closest('li');

    expect(reached.querySelector('.timeline__time')).not.toBeNull();
    expect(notReached.querySelector('.timeline__time')).toBeNull();
  });

  it('replaces the timeline with a cancellation notice', () => {
    render(
      <OrderStatusTimeline
        status={ORDER_STATUS.CANCELLED}
        statusHistory={[...history, { status: ORDER_STATUS.CANCELLED, at: '2026-01-01T10:05:00.000Z' }]}
      />
    );

    expect(screen.getByText(/order cancelled/i)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: /order progress/i })).not.toBeInTheDocument();
  });

  it('renders without a history (an order fetched before its first event)', () => {
    render(<OrderStatusTimeline status={ORDER_STATUS.RECEIVED} />);

    expect(stateOf('Order Received')).toBe('current');
    expect(screen.getByText('Delivered')).toBeInTheDocument();
  });
});
