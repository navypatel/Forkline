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

/** Places a real order through the API so reads are tested against real data. */
async function placeOrder({ quantity = 1, priceMinor = 20000 } = {}) {
  const item = await createMenuItem({ priceMinor });
  const response = await request(app)
    .post('/api/orders')
    .send({
      items: [{ menuItemId: item._id.toString(), quantity }],
      delivery: buildDeliveryDetails(),
    })
    .expect(201);

  return { order: response.body.data, item };
}

describe('GET /api/orders/:id', () => {
  it('returns the order', async () => {
    const { order } = await placeOrder();

    const response = await request(app).get(`/api/orders/${order.id}`).expect(200);

    expect(response.body.data.id).toBe(order.id);
    expect(response.body.data.reference).toBe(order.reference);
  });

  it('404s for a valid id that does not exist', async () => {
    const response = await request(app).get('/api/orders/507f1f77bcf86cd799439011').expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('422s for a malformed id', async () => {
    await request(app).get('/api/orders/12345').expect(422);
  });
});

describe('GET /api/orders/reference/:reference', () => {
  it('finds an order by its human-readable reference', async () => {
    const { order } = await placeOrder();

    const response = await request(app)
      .get(`/api/orders/reference/${order.reference}`)
      .expect(200);

    expect(response.body.data.id).toBe(order.id);
  });

  it('is case-insensitive, because customers type it by hand', async () => {
    const { order } = await placeOrder();

    await request(app)
      .get(`/api/orders/reference/${order.reference.toLowerCase()}`)
      .expect(200);
  });

  it('404s for an unknown reference', async () => {
    await request(app).get('/api/orders/reference/FD-ZZZZZZ').expect(404);
  });
});

describe('GET /api/orders', () => {
  it('returns an empty list when nothing has been ordered', async () => {
    const response = await request(app).get('/api/orders').expect(200);

    expect(response.body.data).toEqual([]);
    expect(response.body.meta.total).toBe(0);
  });

  it('lists orders newest first', async () => {
    const first = await placeOrder();
    const second = await placeOrder();

    const response = await request(app).get('/api/orders').expect(200);

    expect(response.body.data.map((order) => order.id)).toEqual([
      second.order.id,
      first.order.id,
    ]);
  });

  it('filters by status', async () => {
    const { order } = await placeOrder();
    await placeOrder();

    await request(app)
      .patch(`/api/orders/${order.id}/status`)
      .send({ status: ORDER_STATUS.PREPARING })
      .expect(200);

    const response = await request(app)
      .get('/api/orders')
      .query({ status: ORDER_STATUS.PREPARING })
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].id).toBe(order.id);
  });

  it('paginates with accurate meta', async () => {
    await placeOrder();
    await placeOrder();
    await placeOrder();

    const response = await request(app).get('/api/orders').query({ page: 1, limit: 2 }).expect(200);

    expect(response.body.data).toHaveLength(2);
    expect(response.body.meta).toMatchObject({ total: 3, totalPages: 2, hasNextPage: true });
  });

  it('rejects an unknown status filter', async () => {
    await request(app).get('/api/orders').query({ status: 'ON_FIRE' }).expect(422);
  });
});

describe('PATCH /api/orders/:id — editing before preparation', () => {
  it('re-prices the order when items change', async () => {
    const { order } = await placeOrder({ quantity: 1, priceMinor: 20000 });
    const replacement = await createMenuItem({ priceMinor: 30000 });

    const response = await request(app)
      .patch(`/api/orders/${order.id}`)
      .send({ items: [{ menuItemId: replacement._id.toString(), quantity: 2 }] })
      .expect(200);

    expect(response.body.data.pricing.subtotalMinor).toBe(60000);
    expect(response.body.data.pricing.deliveryFeeMinor).toBe(0); // now over the threshold
  });

  it('updates the delivery address without touching the items', async () => {
    const { order } = await placeOrder();

    const response = await request(app)
      .patch(`/api/orders/${order.id}`)
      .send({ delivery: { address: '42 New Street, Indiranagar, Bengaluru 560038' } })
      .expect(200);

    expect(response.body.data.delivery.address).toContain('42 New Street');
    expect(response.body.data.delivery.name).toBe(order.delivery.name);
    expect(response.body.data.items).toHaveLength(1);
  });

  it('rejects an empty patch body', async () => {
    const { order } = await placeOrder();

    await request(app).patch(`/api/orders/${order.id}`).send({}).expect(422);
  });

  it('409s once the kitchen has started preparing', async () => {
    const { order } = await placeOrder();
    await request(app)
      .patch(`/api/orders/${order.id}/status`)
      .send({ status: ORDER_STATUS.PREPARING })
      .expect(200);

    const response = await request(app)
      .patch(`/api/orders/${order.id}`)
      .send({ delivery: { address: '42 New Street, Indiranagar, Bengaluru 560038' } })
      .expect(409);

    expect(response.body.error.message).toMatch(/no longer be edited/i);
  });
});

describe('POST /api/orders/:id/cancel', () => {
  it('cancels a freshly received order and stores the reason', async () => {
    const { order } = await placeOrder();

    const response = await request(app)
      .post(`/api/orders/${order.id}/cancel`)
      .send({ reason: 'Ordered by mistake' })
      .expect(200);

    expect(response.body.data.status).toBe(ORDER_STATUS.CANCELLED);
    expect(response.body.data.cancellationReason).toBe('Ordered by mistake');
    expect(response.body.data.completedAt).toBeTruthy();
  });

  it('cancels without a reason', async () => {
    const { order } = await placeOrder();

    await request(app).post(`/api/orders/${order.id}/cancel`).send({}).expect(200);
  });

  it('cancels while the order is still being prepared', async () => {
    const { order } = await placeOrder();
    await request(app)
      .patch(`/api/orders/${order.id}/status`)
      .send({ status: ORDER_STATUS.PREPARING })
      .expect(200);

    await request(app).post(`/api/orders/${order.id}/cancel`).send({}).expect(200);
  });

  it('409s once the order is out for delivery', async () => {
    const { order } = await placeOrder();
    for (const status of [ORDER_STATUS.PREPARING, ORDER_STATUS.OUT_FOR_DELIVERY]) {
      // eslint-disable-next-line no-await-in-loop
      await request(app).patch(`/api/orders/${order.id}/status`).send({ status }).expect(200);
    }

    const response = await request(app).post(`/api/orders/${order.id}/cancel`).send({}).expect(409);

    expect(response.body.error.message).toMatch(/left the restaurant/i);
  });

  it('409s when cancelling an already-cancelled order', async () => {
    const { order } = await placeOrder();
    await request(app).post(`/api/orders/${order.id}/cancel`).send({}).expect(200);

    await request(app).post(`/api/orders/${order.id}/cancel`).send({}).expect(409);
  });

  it('404s for an unknown order', async () => {
    await request(app)
      .post('/api/orders/507f1f77bcf86cd799439011/cancel')
      .send({})
      .expect(404);
  });
});
