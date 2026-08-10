import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectTestDatabase, clearTestDatabase, disconnectTestDatabase } from '../setup/testDb.js';
import { createMenuItem, buildDeliveryDetails } from '../helpers/factories.js';
import { ORDER_STATUS } from '../../src/constants/orderStatus.js';

const app = createApp();

beforeAll(connectTestDatabase);
afterAll(disconnectTestDatabase);
beforeEach(clearTestDatabase);

const post = (payload) => request(app).post('/api/orders').send(payload);

describe('POST /api/orders — happy path', () => {
  it('creates an order and returns 201 with a full receipt', async () => {
    const item = await createMenuItem({ name: 'Margherita', priceMinor: 32900 });

    const response = await post({
      items: [{ menuItemId: item._id.toString(), quantity: 2 }],
      delivery: buildDeliveryDetails(),
    }).expect(201);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      status: ORDER_STATUS.RECEIVED,
      pricing: {
        subtotalMinor: 65800,
        deliveryFeeMinor: 0, // 65800 clears the 59900 free-delivery threshold
        taxMinor: 3290,
        totalMinor: 69090,
        currency: 'INR',
      },
    });
    expect(response.body.data.reference).toMatch(/^FD-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
  });

  it('snapshots the item name and price onto the order line', async () => {
    const item = await createMenuItem({ name: 'Lava Cake', priceMinor: 21900 });

    const response = await post({
      items: [{ menuItemId: item._id.toString(), quantity: 1 }],
      delivery: buildDeliveryDetails(),
    }).expect(201);

    expect(response.body.data.items[0]).toMatchObject({
      name: 'Lava Cake',
      unitPriceMinor: 21900,
      quantity: 1,
      lineTotalMinor: 21900,
    });
  });

  it('keeps the snapshot even after the catalogue price changes', async () => {
    const item = await createMenuItem({ name: 'Biryani', priceMinor: 42900 });
    const created = await post({
      items: [{ menuItemId: item._id.toString(), quantity: 1 }],
      delivery: buildDeliveryDetails(),
    }).expect(201);

    item.priceMinor = 99900;
    await item.save();

    const fetched = await request(app).get(`/api/orders/${created.body.data.id}`).expect(200);

    expect(fetched.body.data.items[0].unitPriceMinor).toBe(42900);
    expect(fetched.body.data.pricing.totalMinor).toBe(created.body.data.pricing.totalMinor);
  });

  it('seeds the status history with ORDER_RECEIVED', async () => {
    const item = await createMenuItem();

    const response = await post({
      items: [{ menuItemId: item._id.toString(), quantity: 1 }],
      delivery: buildDeliveryDetails(),
    }).expect(201);

    expect(response.body.data.statusHistory).toHaveLength(1);
    expect(response.body.data.statusHistory[0]).toMatchObject({
      status: ORDER_STATUS.RECEIVED,
      source: 'system',
    });
  });

  it('returns an estimated delivery time in the future', async () => {
    const item = await createMenuItem({ preparationMinutes: 20 });

    const response = await post({
      items: [{ menuItemId: item._id.toString(), quantity: 1 }],
      delivery: buildDeliveryDetails(),
    }).expect(201);

    expect(new Date(response.body.data.estimatedDeliveryAt).getTime()).toBeGreaterThan(Date.now());
  });

  it('issues a distinct reference per order', async () => {
    const item = await createMenuItem();
    const payload = {
      items: [{ menuItemId: item._id.toString(), quantity: 1 }],
      delivery: buildDeliveryDetails(),
    };

    const [first, second] = await Promise.all([post(payload), post(payload)]);

    expect(first.body.data.reference).not.toBe(second.body.data.reference);
  });
});

describe('POST /api/orders — pricing cannot be influenced by the client', () => {
  it('ignores a price sent in the request body', async () => {
    const item = await createMenuItem({ priceMinor: 32900 });

    const response = await post({
      items: [
        {
          menuItemId: item._id.toString(),
          quantity: 1,
          // A tampered client trying to buy a ₹329 pizza for ₹1.
          unitPriceMinor: 100,
          price: 1,
        },
      ],
      delivery: buildDeliveryDetails(),
      pricing: { totalMinor: 1 },
    }).expect(201);

    expect(response.body.data.items[0].unitPriceMinor).toBe(32900);
    expect(response.body.data.pricing.subtotalMinor).toBe(32900);
  });

  it('charges the delivery fee on a small basket', async () => {
    const item = await createMenuItem({ priceMinor: 10000 });

    const response = await post({
      items: [{ menuItemId: item._id.toString(), quantity: 1 }],
      delivery: buildDeliveryDetails(),
    }).expect(201);

    expect(response.body.data.pricing).toMatchObject({
      subtotalMinor: 10000,
      deliveryFeeMinor: 4900,
      taxMinor: 500,
      totalMinor: 15400,
    });
  });
});

describe('POST /api/orders — input validation', () => {
  it('rejects an empty cart', async () => {
    const response = await post({ items: [], delivery: buildDeliveryDetails() }).expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details[0].message).toMatch(/cart is empty/i);
  });

  it('rejects a missing items array', async () => {
    await post({ delivery: buildDeliveryDetails() }).expect(422);
  });

  it('rejects a missing delivery block', async () => {
    const item = await createMenuItem();

    const response = await post({
      items: [{ menuItemId: item._id.toString(), quantity: 1 }],
    }).expect(422);

    expect(response.body.error.details.some((d) => d.path.startsWith('delivery'))).toBe(true);
  });

  it('reports every invalid field at once rather than one at a time', async () => {
    const item = await createMenuItem();

    const response = await post({
      items: [{ menuItemId: item._id.toString(), quantity: 1 }],
      delivery: { name: 'A', phone: 'call me', address: 'short' },
    }).expect(422);

    const paths = response.body.error.details.map((detail) => detail.path);
    expect(paths).toEqual(
      expect.arrayContaining(['delivery.name', 'delivery.phone', 'delivery.address'])
    );
  });

  it.each([
    ['zero', 0],
    ['negative', -3],
    ['fractional', 1.5],
    ['over the per-item cap', 21],
  ])('rejects a %s quantity', async (_label, quantity) => {
    const item = await createMenuItem();

    await post({
      items: [{ menuItemId: item._id.toString(), quantity }],
      delivery: buildDeliveryDetails(),
    }).expect(422);
  });

  it('rejects a malformed menu item id', async () => {
    await post({
      items: [{ menuItemId: 'nope', quantity: 1 }],
      delivery: buildDeliveryDetails(),
    }).expect(422);
  });

  it('rejects duplicate lines for the same menu item', async () => {
    const item = await createMenuItem();

    const response = await post({
      items: [
        { menuItemId: item._id.toString(), quantity: 1 },
        { menuItemId: item._id.toString(), quantity: 2 },
      ],
      delivery: buildDeliveryDetails(),
    }).expect(422);

    expect(response.body.error.details[0].message).toMatch(/duplicate/i);
  });

  it.each([
    ['too short', '12345'],
    ['pure prose', 'call me maybe'],
    ['too many digits', '+1234567890123456789'],
  ])('rejects a %s phone number', async (_label, phone) => {
    const item = await createMenuItem();

    await post({
      items: [{ menuItemId: item._id.toString(), quantity: 1 }],
      delivery: buildDeliveryDetails({ phone }),
    }).expect(422);
  });

  it.each(['+91 98765 43210', '(555) 010-1234', '9876543210'])(
    'accepts the real-world phone format %s',
    async (phone) => {
      const item = await createMenuItem();

      await post({
        items: [{ menuItemId: item._id.toString(), quantity: 1 }],
        delivery: buildDeliveryDetails({ phone }),
      }).expect(201);
    }
  );

  it('trims whitespace on delivery fields', async () => {
    const item = await createMenuItem();

    const response = await post({
      items: [{ menuItemId: item._id.toString(), quantity: 1 }],
      delivery: buildDeliveryDetails({ name: '   Aarav Sharma   ' }),
    }).expect(201);

    expect(response.body.data.delivery.name).toBe('Aarav Sharma');
  });

  it('returns 400 for malformed JSON', async () => {
    const response = await request(app)
      .post('/api/orders')
      .set('Content-Type', 'application/json')
      .send('{"items": [')
      .expect(400);

    expect(response.body.error.code).toBe('BAD_REQUEST');
  });
});

describe('POST /api/orders — business rules', () => {
  it('422s when a cart references a menu item that no longer exists', async () => {
    const response = await post({
      items: [{ menuItemId: '507f1f77bcf86cd799439011', quantity: 1 }],
      delivery: buildDeliveryDetails(),
    }).expect(422);

    expect(response.body.error.message).toMatch(/no longer exist/i);
  });

  it('422s when an item is unavailable, naming the sold-out dish', async () => {
    const item = await createMenuItem({ name: 'Mango Sticky Rice', isAvailable: false });

    const response = await post({
      items: [{ menuItemId: item._id.toString(), quantity: 1 }],
      delivery: buildDeliveryDetails(),
    }).expect(422);

    expect(response.body.error.details[0].message).toMatch(/Mango Sticky Rice/);
  });

  it('rejects the whole order if any single line is unavailable (all-or-nothing)', async () => {
    const available = await createMenuItem({ isAvailable: true });
    const soldOut = await createMenuItem({ isAvailable: false });

    await post({
      items: [
        { menuItemId: available._id.toString(), quantity: 1 },
        { menuItemId: soldOut._id.toString(), quantity: 1 },
      ],
      delivery: buildDeliveryDetails(),
    }).expect(422);
  });
});
