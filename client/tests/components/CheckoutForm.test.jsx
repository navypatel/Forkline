import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CheckoutForm } from '../../src/components/checkout/CheckoutForm.jsx';

const VALID = {
  name: 'Aarav Sharma',
  phone: '+91 98765 43210',
  address: '12 Bandra Hill Road, Mumbai',
};

function setup(props = {}) {
  const onSubmit = vi.fn();
  const utils = render(<CheckoutForm onSubmit={onSubmit} isSubmitting={false} {...props} />);
  return { ...utils, onSubmit, user: userEvent.setup() };
}

const fillValidForm = async (user) => {
  await user.type(screen.getByLabelText(/full name/i), VALID.name);
  await user.type(screen.getByLabelText(/phone number/i), VALID.phone);
  await user.type(screen.getByLabelText(/delivery address/i), VALID.address);
};

describe('<CheckoutForm />', () => {
  it('collects the delivery details the brief asks for', () => {
    setup();

    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/phone number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/delivery address/i)).toBeInTheDocument();
  });

  it('submits a trimmed payload with blank optionals stripped', async () => {
    const { user, onSubmit } = setup();

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: /place order/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith(VALID);
  });

  it('blocks submission and reports every problem at once', async () => {
    const { user, onSubmit } = setup();

    await user.click(screen.getByRole('button', { name: /place order/i }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(/please enter your name/i)).toBeInTheDocument();
    expect(screen.getByText(/please enter a phone number/i)).toBeInTheDocument();
    expect(screen.getByText(/please enter a delivery address/i)).toBeInTheDocument();
  });

  it('moves focus to the first invalid field so keyboard users are not stranded', async () => {
    const { user } = setup();

    await user.click(screen.getByRole('button', { name: /place order/i }));

    expect(screen.getByLabelText(/full name/i)).toHaveFocus();
  });

  it('marks invalid fields for assistive tech', async () => {
    const { user } = setup();

    await user.click(screen.getByRole('button', { name: /place order/i }));

    const nameInput = screen.getByLabelText(/full name/i);
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(nameInput).toHaveAccessibleDescription(/please enter your name/i);
  });

  it('stays quiet while a field is being typed for the first time', async () => {
    const { user } = setup();

    await user.type(screen.getByLabelText(/full name/i), 'A');

    // "Reward early, punish late": no error until the field is left.
    expect(screen.queryByText(/at least 2 characters/i)).not.toBeInTheDocument();
  });

  it('validates on blur once the field has been visited', async () => {
    const { user } = setup();

    await user.type(screen.getByLabelText(/full name/i), 'A');
    await user.tab();

    expect(screen.getByText(/at least 2 characters/i)).toBeInTheDocument();
  });

  it('clears the error as soon as the input becomes valid', async () => {
    const { user } = setup();

    await user.type(screen.getByLabelText(/full name/i), 'A');
    await user.tab();
    expect(screen.getByText(/at least 2 characters/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/full name/i), 'arav');

    expect(screen.queryByText(/at least 2 characters/i)).not.toBeInTheDocument();
  });

  it('displays server-side field errors alongside the matching input', () => {
    setup({ serverErrors: { phone: 'We cannot deliver to this number' } });

    expect(screen.getByText(/cannot deliver to this number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/phone number/i)).toHaveAttribute('aria-invalid', 'true');
  });

  it('disables the form while the order is in flight to prevent a double charge', () => {
    setup({ isSubmitting: true });

    expect(screen.getByRole('button', { name: /placing order/i })).toBeDisabled();
    expect(screen.getByLabelText(/full name/i)).toBeDisabled();
  });

  it('passes optional fields through when they are filled', async () => {
    const { user, onSubmit } = setup();

    await fillValidForm(user);
    await user.type(screen.getByLabelText(/city/i), 'Mumbai');
    await user.type(screen.getByLabelText(/postal code/i), '400050');
    await user.click(screen.getByRole('button', { name: /place order/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      ...VALID,
      city: 'Mumbai',
      postalCode: '400050',
    });
  });
});
