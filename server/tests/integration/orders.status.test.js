import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectTestDatabase, clearTestDatabase, disconnectTestDatabase } from '../setup/testDb.js';
import { createMenuItem, buildDeliveryDetails } from '../helpers/factories.js';
import { ORDER_STATUS } from '../../src/constants/orderStatus.js';
import { transitionOrderStatus } from '../../src/services/order.service.js';

const app = createApp();

beforeAll(connectTestDatabase);
afterAll(disconnectTestDatabase);
beforeEach(clearTestDatabase);

async function placeOrder() {
  const item = await createMenuItem();
  const response = await request(app)
    .post('/api/orders')
    .send({
      items: [{ menuItemId: item._id.toString(), quantity: 1 }],
      delivery: buildDeliveryDetails(),
    })
    .expect(201);
  return response.body.data;
}

const setStatus = (id, status, body = {}) =>
  request(app).patch(`/api/orders/${id}/status`).send({ status, ...body });

describe('PATCH /api/orders/:id/status — valid transitions', () => {
  it('walks the full happy path end to end', async () => {
    const order = await placeOrder();

    const preparing = await setStatus(order.id, ORDER_STATUS.PREPARING).expect(200);
    expect(preparing.body.data.status).toBe(ORDER_STATUS.PREPARING);

    const outForDelivery = await setStatus(order.id, ORDER_STATUS.OUT_FOR_DELIVERY).expect(200);
    expect(outForDelivery.body.data.status).toBe(ORDER_STATUS.OUT_FOR_DELIVERY);

    const delivered = await setStatus(order.id, ORDER_STATUS.DELIVERED).expect(200);
    expect(delivered.body.data.status).toBe(ORDER_STATUS.DELIVERED);
  });

  it('appends to the status history in chronological order', async () => {
    const order = await placeOrder();
    await setStatus(order.id, ORDER_STATUS.PREPARING).expect(200);
    const response = await setStatus(order.id, ORDER_STATUS.OUT_FOR_DELIVERY).expect(200);

    expect(response.body.data.statusHistory.map((entry) => entry.status)).toEqual([
      ORDER_STATUS.RECEIVED,
      ORDER_STATUS.PREPARING,
      ORDER_STATUS.OUT_FOR_DELIVERY,
    ]);

    const timestamps = response.body.data.statusHistory.map((entry) =>
      new Date(entry.at).getTime()
    );
    expect([...timestamps].sort((a, b) => a - b)).toEqual(timestamps);
  });

  it('records the note and attributes the change to staff', async () => {
    const order = await placeOrder();

    const response = await setStatus(order.id, ORDER_STATUS.PREPARING, {
      note: 'Chef started the order',
    }).expect(200);

    expect(response.body.data.statusHistory.at(-1)).toMatchObject({
      note: 'Chef started the order',
      source: 'staff',
    });
  });

  it('stamps completedAt only when the order reaches a terminal status', async () => {
    const order = await placeOrder();

    const preparing = await setStatus(order.id, ORDER_STATUS.PREPARING).expect(200);
    expect(preparing.body.data.completedAt).toBeUndefined();

    await setStatus(order.id, ORDER_STATUS.OUT_FOR_DELIVERY).expect(200);
    const delivered = await setStatus(order.id, ORDER_STATUS.DELIVERED).expect(200);
    expect(delivered.body.data.completedAt).toBeTruthy();
  });
});

describe('PATCH /api/orders/:id/status — invalid transitions', () => {
  it('409s when skipping a step', async () => {
    const order = await placeOrder();

    const response = await setStatus(order.id, ORDER_STATUS.OUT_FOR_DELIVERY).expect(409);

    expect(response.body.error.code).toBe('CONFLICT');
    expect(response.body.error.message).toMatch(/cannot move an order/i);
  });

  it('409s when moving backwards', async () => {
    const order = await placeOrder();
    await setStatus(order.id, ORDER_STATUS.PREPARING).expect(200);

    await setStatus(order.id, ORDER_STATUS.RECEIVED).expect(409);
  });

  it('409s when setting the status it already has', async () => {
    const order = await placeOrder();

    const response = await setStatus(order.id, ORDER_STATUS.RECEIVED).expect(409);

    expect(response.body.error.message).toMatch(/already/i);
  });

  it('409s on any change after delivery', async () => {
    const order = await placeOrder();
    await setStatus(order.id, ORDER_STATUS.PREPARING).expect(200);
    await setStatus(order.id, ORDER_STATUS.OUT_FOR_DELIVERY).expect(200);
    await setStatus(order.id, ORDER_STATUS.DELIVERED).expect(200);

    const response = await setStatus(order.id, ORDER_STATUS.CANCELLED).expect(409);

    expect(response.body.error.message).toMatch(/no longer change status/i);
  });

  it('409s on any change after cancellation', async () => {
    const order = await placeOrder();
    await request(app).post(`/api/orders/${order.id}/cancel`).send({}).expect(200);

    await setStatus(order.id, ORDER_STATUS.PREPARING).expect(409);
  });
});

describe('PATCH /api/orders/:id/status — validation', () => {
  it('422s for a status outside the enum', async () => {
    const order = await placeOrder();

    const response = await setStatus(order.id, 'TELEPORTING').expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details[0].message).toMatch(/must be one of/i);
  });

  it('422s when status is missing', async () => {
    const order = await placeOrder();

    await request(app).patch(`/api/orders/${order.id}/status`).send({}).expect(422);
  });

  it('422s for an over-long note', async () => {
    const order = await placeOrder();

    await setStatus(order.id, ORDER_STATUS.PREPARING, { note: 'x'.repeat(201) }).expect(422);
  });

  it('404s for an unknown order', async () => {
    await request(app)
      .patch('/api/orders/507f1f77bcf86cd799439011/status')
      .send({ status: ORDER_STATUS.PREPARING })
      .expect(404);
  });
});

describe('concurrency — compare-and-swap guard', () => {
  it('lets exactly one of two simultaneous identical transitions win', async () => {
    const order = await placeOrder();

    const results = await Promise.allSettled([
      setStatus(order.id, ORDER_STATUS.PREPARING),
      setStatus(order.id, ORDER_STATUS.PREPARING),
    ]);

    const statuses = results.map((result) => result.value?.status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(1);
    expect(statuses.filter((status) => status === 409)).toHaveLength(1);

    const final = await request(app).get(`/api/orders/${order.id}`).expect(200);
    // One transition => exactly one new history entry.
    expect(final.body.data.statusHistory).toHaveLength(2);
  });

  it('skips a guarded transition when the order already moved on', async () => {
    const order = await placeOrder();
    await setStatus(order.id, ORDER_STATUS.PREPARING).expect(200);

    // Simulates a queued simulator tick firing after a human intervened: the
    // order is no longer RECEIVED, so the tick must no-op rather than throw.
    const result = await transitionOrderStatus(order.id, ORDER_STATUS.PREPARING, {
      source: 'simulation',
      expectedStatus: ORDER_STATUS.RECEIVED,
    });

    expect(result).toBeNull();

    const final = await request(app).get(`/api/orders/${order.id}`).expect(200);
    expect(final.body.data.statusHistory).toHaveLength(2);
  });
});

describe('GET /api/orders/statuses', () => {
  it('publishes the status catalogue with display labels', async () => {
    const response = await request(app).get('/api/orders/statuses').expect(200);

    expect(response.body.data).toEqual(
      expect.arrayContaining([
        { value: ORDER_STATUS.RECEIVED, label: 'Order Received' },
        { value: ORDER_STATUS.PREPARING, label: 'Preparing' },
        { value: ORDER_STATUS.OUT_FOR_DELIVERY, label: 'Out for Delivery' },
      ])
    );
  });
});
