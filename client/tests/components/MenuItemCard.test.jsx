import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MenuItemCard } from '../../src/components/menu/MenuItemCard.jsx';

const item = (overrides = {}) => ({
  id: '65f000000000000000000001',
  name: 'Paneer Tikka',
  description: 'Char-grilled cottage cheese with mint chutney',
  priceMinor: 32900,
  imageUrl: 'https://example.test/paneer.jpg',
  isVegetarian: true,
  isAvailable: true,
  spiceLevel: 2,
  rating: 4.6,
  preparationMinutes: 18,
  ...overrides,
});

function setup(overrides = {}, props = {}) {
  const handlers = { onAdd: vi.fn(), onIncrement: vi.fn(), onDecrement: vi.fn() };
  const utils = render(
    <MenuItemCard item={item(overrides)} quantityInCart={0} {...handlers} {...props} />
  );
  return { ...utils, ...handlers };
}

describe('<MenuItemCard />', () => {
  it('shows the four fields the brief requires: name, description, price and image', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Paneer Tikka' })).toBeInTheDocument();
    expect(screen.getByText(/char-grilled cottage cheese/i)).toBeInTheDocument();
    expect(screen.getByText('₹329')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Paneer Tikka' })).toHaveAttribute(
      'src',
      'https://example.test/paneer.jpg'
    );
  });

  it('shows dietary and spice badges', () => {
    setup();
    expect(screen.getByText('Veg')).toBeInTheDocument();
    expect(screen.getByText('Medium')).toBeInTheDocument();
  });

  it('hides the veg badge for non-vegetarian dishes', () => {
    setup({ isVegetarian: false });
    expect(screen.queryByText('Veg')).not.toBeInTheDocument();
  });

  it('calls onAdd with the whole item so the cart can snapshot it', async () => {
    const user = userEvent.setup();
    const { onAdd } = setup();

    await user.click(screen.getByRole('button', { name: 'Add Paneer Tikka to cart' }));

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ id: item().id }));
  });

  it('swaps the Add button for a stepper once the dish is in the cart', () => {
    setup({}, { quantityInCart: 2 });

    expect(screen.queryByRole('button', { name: /add paneer tikka/i })).not.toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /increase quantity of Paneer Tikka/i })).toBeInTheDocument();
  });

  it('wires the stepper to the id, not the whole item', async () => {
    const user = userEvent.setup();
    const { onIncrement, onDecrement } = setup({}, { quantityInCart: 2 });

    await user.click(screen.getByRole('button', { name: /increase quantity/i }));
    await user.click(screen.getByRole('button', { name: /decrease quantity/i }));

    expect(onIncrement).toHaveBeenCalledWith(item().id);
    expect(onDecrement).toHaveBeenCalledWith(item().id);
  });

  it('caps the stepper at the per-item maximum', () => {
    setup({}, { quantityInCart: 20 });
    expect(screen.getByRole('button', { name: /increase quantity/i })).toBeDisabled();
  });

  it('marks a sold-out dish as unorderable', () => {
    setup({ isAvailable: false });

    expect(screen.getByText('Sold out')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unavailable' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /add .* to cart/i })).not.toBeInTheDocument();
  });

  it('falls back to a placeholder when the image fails, never a broken icon', () => {
    setup();

    // Simulate the CDN being down. fireEvent is required here: `error` does not
    // bubble, so a raw dispatchEvent never reaches React's handler.
    fireEvent.error(screen.getByRole('img', { name: 'Paneer Tikka' }));

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
