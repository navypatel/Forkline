import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../../src/App.jsx';

/**
 * End-to-end-ish coverage of the customer journey with `fetch` stubbed at the
 * boundary. It exercises the real router, real cart context and real components
 * — only the network is fake — so it catches wiring mistakes that per-component
 * tests cannot see.
 */

const MENU = [
  {
    id: '65f000000000000000000001',
    name: 'Paneer Tikka',
    description: 'Char-grilled cottage cheese with mint chutney',
    category: 'starters',
    priceMinor: 32900,
    imageUrl: 'https://example.test/paneer.jpg',
    isVegetarian: true,
    isAvailable: true,
    spiceLevel: 2,
    rating: 4.6,
    preparationMinutes: 18,
  },
  {
    id: '65f000000000000000000002',
    name: 'Butter Chicken',
    description: 'Slow-cooked in a tomato and cream gravy',
    category: 'mains',
    priceMinor: 44900,
    imageUrl: 'https://example.test/butter-chicken.jpg',
    isVegetarian: false,
    isAvailable: true,
    spiceLevel: 1,
    rating: 4.8,
    preparationMinutes: 25,
  },
  {
    id: '65f000000000000000000003',
    name: 'Mango Sticky Rice',
    description: 'Seasonal — currently unavailable',
    category: 'desserts',
    priceMinor: 24900,
    imageUrl: 'https://example.test/mango.jpg',
    isVegetarian: true,
    isAvailable: false,
    spiceLevel: 0,
    rating: 4.4,
    preparationMinutes: 10,
  },
];

const PLACED_ORDER = {
  id: '65f0000000000000000000aa',
  reference: 'FD-7Q2K4M',
  status: 'ORDER_RECEIVED',
  items: [
    {
      menuItemId: MENU[0].id,
      name: 'Paneer Tikka',
      unitPriceMinor: 32900,
      quantity: 2,
      lineTotalMinor: 65800,
    },
  ],
  delivery: {
    name: 'Aarav Sharma',
    phone: '+91 98765 43210',
    address: '12 Bandra Hill Road, Mumbai',
  },
  pricing: {
    subtotalMinor: 65800,
    deliveryFeeMinor: 0,
    taxMinor: 3290,
    totalMinor: 69090,
    currency: 'INR',
  },
  statusHistory: [{ status: 'ORDER_RECEIVED', at: '2026-01-01T10:00:00.000Z', source: 'system' }],
  itemCount: 2,
  placedAt: '2026-01-01T10:00:00.000Z',
  estimatedDeliveryAt: '2026-01-01T10:35:00.000Z',
};

const ok = (data, meta) => ({
  ok: true,
  status: 200,
  json: async () => ({ success: true, data, ...(meta ? { meta } : {}) }),
});

const fail = (status, code, message, details) => ({
  ok: false,
  status,
  json: async () => ({ success: false, error: { code, message, details } }),
});

/** Routes a stubbed request by URL, so tests only override what they care about. */
function stubApi(overrides = {}) {
  return vi.fn(async (url, options = {}) => {
    const path = String(url);
    const method = options.method ?? 'GET';

    if (overrides.match) {
      const custom = await overrides.match(path, method);
      if (custom) return custom;
    }

    if (path.includes('/api/menu/categories')) {
      return ok([
        { category: 'starters', count: 1 },
        { category: 'mains', count: 1 },
        { category: 'desserts', count: 1 },
      ]);
    }
    if (path.includes('/api/menu')) return ok(MENU, { total: MENU.length });
    if (path.includes('/api/orders') && method === 'POST') return ok(PLACED_ORDER);
    if (path.includes('/api/orders/')) return ok(PLACED_ORDER);

    throw new Error(`Unstubbed request: ${method} ${path}`);
  });
}

const renderApp = (route = '/') =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>
  );

/**
 * The header cart link, scoped to the nav — the add-to-cart toast also renders
 * a "View cart" link, so an unscoped query is ambiguous.
 */
const cartLink = () =>
  within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: /cart/i });

beforeEach(() => {
  vi.stubGlobal('fetch', stubApi());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('menu page', () => {
  it('lists the dishes returned by the API', async () => {
    renderApp();

    expect(await screen.findByRole('heading', { name: 'Paneer Tikka' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Butter Chicken' })).toBeInTheDocument();
  });

  it('requests a filtered menu when a category chip is pressed', async () => {
    const user = userEvent.setup();
    renderApp();

    await screen.findByRole('heading', { name: 'Paneer Tikka' });
    await user.click(await screen.findByRole('button', { name: /mains/i }));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('category=mains'),
        expect.anything()
      );
    });
  });

  it('requests only vegetarian dishes when the toggle is on', async () => {
    const user = userEvent.setup();
    renderApp();

    await screen.findByRole('heading', { name: 'Paneer Tikka' });
    await user.click(screen.getByRole('button', { name: /veg only/i }));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('vegetarian=true'),
        expect.anything()
      );
    });
  });

  it('surfaces a retry affordance when the menu cannot be loaded', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (String(url).includes('/api/menu/categories')) return ok([]);
        return fail(500, 'INTERNAL_ERROR', 'Something went wrong');
      })
    );

    renderApp();

    expect(await screen.findByText(/could not load the menu/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });

  it('explains a transport failure in plain language', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));

    renderApp();

    expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument();
  });
});

describe('cart', () => {
  it('adds a dish and reflects it in the header badge', async () => {
    const user = userEvent.setup();
    renderApp();

    await screen.findByRole('heading', { name: 'Paneer Tikka' });
    await user.click(screen.getByRole('button', { name: /add paneer tikka to cart/i }));

    expect(within(cartLink()).getByText('1')).toBeInTheDocument();
  });

  it('merges a repeat add into one line instead of two', async () => {
    const user = userEvent.setup();
    renderApp();

    await screen.findByRole('heading', { name: 'Paneer Tikka' });
    await user.click(screen.getByRole('button', { name: /add paneer tikka to cart/i }));
    await user.click(screen.getByRole('button', { name: /increase quantity of Paneer Tikka/i }));

    await user.click(cartLink());

    expect(screen.getAllByText('Paneer Tikka')).toHaveLength(1);

    // The subtotal row proves both units are on the single line: 2 × ₹329.
    const subtotalRow = screen.getByText(/subtotal \(2 items\)/i).closest('.total-row');
    expect(within(subtotalRow).getByText('₹658')).toBeInTheDocument();
  });

  it('shows an empty state before anything is added', async () => {
    renderApp('/cart');
    expect(await screen.findByText(/your cart is empty/i)).toBeInTheDocument();
  });

  it('redirects checkout back to the cart when there is nothing to buy', async () => {
    renderApp('/checkout');
    expect(await screen.findByText(/your cart is empty/i)).toBeInTheDocument();
  });
});

describe('checkout', () => {
  /** Menu -> add 2 x Paneer Tikka -> checkout form. */
  async function goToCheckout(user) {
    renderApp();

    await screen.findByRole('heading', { name: 'Paneer Tikka' });
    await user.click(screen.getByRole('button', { name: /add paneer tikka to cart/i }));
    await user.click(screen.getByRole('button', { name: /increase quantity of Paneer Tikka/i }));

    await user.click(cartLink());
    await user.click(screen.getByRole('button', { name: /proceed to checkout/i }));

    return screen.findByRole('heading', { name: /delivery details/i });
  }

  it('posts item ids and quantities only — never prices', async () => {
    const user = userEvent.setup();
    await goToCheckout(user);

    await user.type(screen.getByLabelText(/full name/i), 'Aarav Sharma');
    await user.type(screen.getByLabelText(/phone number/i), '+91 98765 43210');
    await user.type(screen.getByLabelText(/delivery address/i), '12 Bandra Hill Road, Mumbai');
    await user.click(screen.getByRole('button', { name: /place order/i }));

    await waitFor(() => {
      const post = fetch.mock.calls.find(([, options]) => options?.method === 'POST');
      expect(post).toBeDefined();

      const body = JSON.parse(post[1].body);
      expect(body).toEqual({
        items: [{ menuItemId: MENU[0].id, quantity: 2 }],
        delivery: {
          name: 'Aarav Sharma',
          phone: '+91 98765 43210',
          address: '12 Bandra Hill Road, Mumbai',
        },
      });
      expect(JSON.stringify(body)).not.toContain('priceMinor');
    });
  });

  it('lands on the tracking page after a successful order', async () => {
    const user = userEvent.setup();
    await goToCheckout(user);

    await user.type(screen.getByLabelText(/full name/i), 'Aarav Sharma');
    await user.type(screen.getByLabelText(/phone number/i), '+91 98765 43210');
    await user.type(screen.getByLabelText(/delivery address/i), '12 Bandra Hill Road, Mumbai');
    await user.click(screen.getByRole('button', { name: /place order/i }));

    expect(await screen.findByText(/FD-7Q2K4M/)).toBeInTheDocument();
    expect(screen.getByText('Order Received')).toBeInTheDocument();
  });

  it('keeps the cart intact when the server rejects the order', async () => {
    const user = userEvent.setup();

    vi.stubGlobal(
      'fetch',
      stubApi({
        match: async (path, method) =>
          path.includes('/api/orders') && method === 'POST'
            ? fail(422, 'ITEMS_UNAVAILABLE', 'Some items are no longer available')
            : null,
      })
    );

    await goToCheckout(user);

    await user.type(screen.getByLabelText(/full name/i), 'Aarav Sharma');
    await user.type(screen.getByLabelText(/phone number/i), '+91 98765 43210');
    await user.type(screen.getByLabelText(/delivery address/i), '12 Bandra Hill Road, Mumbai');
    await user.click(screen.getByRole('button', { name: /place order/i }));

    expect(await screen.findByText(/no longer available/i)).toBeInTheDocument();

    // Still on checkout, cart untouched — the customer can retry or edit.
    expect(within(cartLink()).getByText('2')).toBeInTheDocument();
  });

  it('maps server field errors onto the matching input', async () => {
    const user = userEvent.setup();

    vi.stubGlobal(
      'fetch',
      stubApi({
        match: async (path, method) =>
          path.includes('/api/orders') && method === 'POST'
            ? fail(422, 'VALIDATION_ERROR', 'Validation failed', [
                { path: 'delivery.phone', message: 'We cannot deliver to this number' },
              ])
            : null,
      })
    );

    await goToCheckout(user);

    await user.type(screen.getByLabelText(/full name/i), 'Aarav Sharma');
    await user.type(screen.getByLabelText(/phone number/i), '+91 98765 43210');
    await user.type(screen.getByLabelText(/delivery address/i), '12 Bandra Hill Road, Mumbai');
    await user.click(screen.getByRole('button', { name: /place order/i }));

    expect(await screen.findByText(/cannot deliver to this number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/phone number/i)).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('order tracking', () => {
  it('renders the status, receipt and delivery address', async () => {
    renderApp(`/orders/${PLACED_ORDER.id}`);

    expect(await screen.findByText(/FD-7Q2K4M/)).toBeInTheDocument();
    expect(screen.getByText('₹690.9')).toBeInTheDocument();
    expect(screen.getByText('12 Bandra Hill Road, Mumbai')).toBeInTheDocument();
    expect(screen.getByText('Free')).toBeInTheDocument();
  });

  it('reports progress for assistive tech', async () => {
    renderApp(`/orders/${PLACED_ORDER.id}`);

    const progress = await screen.findByRole('progressbar', { name: /delivery progress/i });
    expect(progress).toHaveAttribute('aria-valuenow', '0');
  });

  it('offers cancellation while the order is still at the restaurant', async () => {
    renderApp(`/orders/${PLACED_ORDER.id}`);
    expect(await screen.findByRole('button', { name: /cancel order/i })).toBeInTheDocument();
  });

  it('hides cancellation once the food is out for delivery', async () => {
    vi.stubGlobal(
      'fetch',
      stubApi({
        match: async (path, method) =>
          path.includes('/api/orders/') && method === 'GET'
            ? ok({ ...PLACED_ORDER, status: 'OUT_FOR_DELIVERY' })
            : null,
      })
    );

    renderApp(`/orders/${PLACED_ORDER.id}`);

    await screen.findByText(/FD-7Q2K4M/);
    expect(screen.queryByRole('button', { name: /cancel order/i })).not.toBeInTheDocument();
  });

  it('does not claim to be live when the socket is down', async () => {
    // The global socket.io-client mock never fires `connect`.
    renderApp(`/orders/${PLACED_ORDER.id}`);

    await screen.findByText(/FD-7Q2K4M/);
    expect(screen.getByText(/reconnecting/i)).toBeInTheDocument();
  });

  it('explains a missing order instead of showing a blank screen', async () => {
    vi.stubGlobal(
      'fetch',
      stubApi({
        match: async (path) =>
          path.includes('/api/orders/') ? fail(404, 'NOT_FOUND', 'Order not found') : null,
      })
    );

    renderApp('/orders/65f0000000000000000000ff');

    expect(await screen.findByText(/order not found/i)).toBeInTheDocument();
  });
});

describe('routing', () => {
  it('shows a friendly 404 for an unknown page', async () => {
    renderApp('/nowhere');
    expect(await screen.findByText(/off the menu/i)).toBeInTheDocument();
  });

  it('redirects /track/:id to the canonical tracking route', async () => {
    renderApp(`/track/${PLACED_ORDER.id}`);
    expect(await screen.findByText(/FD-7Q2K4M/)).toBeInTheDocument();
  });
});
