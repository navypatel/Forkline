import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectTestDatabase, clearTestDatabase, disconnectTestDatabase } from '../setup/testDb.js';
import { createMenuItem } from '../helpers/factories.js';

const app = createApp();

beforeAll(connectTestDatabase);
afterAll(disconnectTestDatabase);
beforeEach(clearTestDatabase);

describe('GET /api/menu', () => {
  it('returns an empty list (not a 404) when the menu has no items', async () => {
    const response = await request(app).get('/api/menu').expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual([]);
    expect(response.body.meta.total).toBe(0);
  });

  it('returns available menu items with the documented shape', async () => {
    await createMenuItem({ name: 'Margherita', priceMinor: 32900, category: 'pizza' });

    const response = await request(app).get('/api/menu').expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      name: 'Margherita',
      priceMinor: 32900,
      price: 329, // major-unit convenience field for the UI
      category: 'pizza',
      isAvailable: true,
    });
    expect(response.body.data[0].id).toEqual(expect.any(String));
    expect(response.body.data[0]._id).toBeUndefined();
  });

  it('hides unavailable items by default', async () => {
    await createMenuItem({ name: 'Sold Out Dish', isAvailable: false });
    await createMenuItem({ name: 'In Stock Dish', isAvailable: true });

    const response = await request(app).get('/api/menu').expect(200);

    expect(response.body.data.map((item) => item.name)).toEqual(['In Stock Dish']);
  });

  it('includes unavailable items when explicitly requested', async () => {
    await createMenuItem({ name: 'Sold Out Dish', isAvailable: false });

    const response = await request(app)
      .get('/api/menu')
      .query({ includeUnavailable: 'true' })
      .expect(200);

    expect(response.body.data).toHaveLength(1);
  });

  it('filters by category', async () => {
    await createMenuItem({ name: 'Pizza One', category: 'pizza' });
    await createMenuItem({ name: 'Burger One', category: 'burgers' });

    const response = await request(app).get('/api/menu').query({ category: 'burgers' }).expect(200);

    expect(response.body.data.map((item) => item.name)).toEqual(['Burger One']);
  });

  it('filters by vegetarian flag', async () => {
    await createMenuItem({ name: 'Veg Dish', isVegetarian: true });
    await createMenuItem({ name: 'Meat Dish', isVegetarian: false });

    const response = await request(app).get('/api/menu').query({ vegetarian: 'true' }).expect(200);

    expect(response.body.data.map((item) => item.name)).toEqual(['Veg Dish']);
  });

  it('searches name, description and tags case-insensitively', async () => {
    await createMenuItem({ name: 'Truffle Fries', description: 'Crispy and golden' });
    await createMenuItem({ name: 'Plain Salad', description: 'Fresh greens' });

    const response = await request(app).get('/api/menu').query({ search: 'TRUFFLE' }).expect(200);

    expect(response.body.data.map((item) => item.name)).toEqual(['Truffle Fries']);
  });

  it('treats regex metacharacters in ?search as literal text', async () => {
    await createMenuItem({ name: 'Combo (50% off)' });

    // Would throw or match everything if the input were interpolated unescaped.
    const response = await request(app).get('/api/menu').query({ search: '(50%' }).expect(200);

    expect(response.body.data).toHaveLength(1);
  });

  it('paginates and reports accurate meta', async () => {
    await createMenuItem({ name: 'AAA Item' });
    await createMenuItem({ name: 'BBB Item' });
    await createMenuItem({ name: 'CCC Item' });

    const response = await request(app).get('/api/menu').query({ page: 2, limit: 2 }).expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.meta).toMatchObject({
      total: 3,
      page: 2,
      limit: 2,
      totalPages: 2,
      hasNextPage: false,
    });
  });

  it('rejects an out-of-range limit with a field-level message', async () => {
    const response = await request(app).get('/api/menu').query({ limit: 500 }).expect(422);

    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details[0].path).toBe('limit');
  });

  it('rejects a non-numeric page', async () => {
    await request(app).get('/api/menu').query({ page: 'abc' }).expect(422);
  });
});

describe('GET /api/menu/categories', () => {
  it('groups available items by category with counts', async () => {
    await createMenuItem({ category: 'pizza' });
    await createMenuItem({ category: 'pizza' });
    await createMenuItem({ category: 'burgers' });
    await createMenuItem({ category: 'desserts', isAvailable: false });

    const response = await request(app).get('/api/menu/categories').expect(200);

    expect(response.body.data).toEqual([
      { category: 'burgers', count: 1 },
      { category: 'pizza', count: 2 },
    ]);
  });
});

describe('GET /api/menu/:id', () => {
  it('returns a single menu item', async () => {
    const item = await createMenuItem({ name: 'Lava Cake' });

    const response = await request(app).get(`/api/menu/${item._id}`).expect(200);

    expect(response.body.data.name).toBe('Lava Cake');
  });

  it('404s for a well-formed id that does not exist', async () => {
    const response = await request(app).get('/api/menu/507f1f77bcf86cd799439011').expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('422s for a malformed id rather than letting Mongoose throw', async () => {
    const response = await request(app).get('/api/menu/not-an-object-id').expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('API infrastructure', () => {
  it('reports health', async () => {
    const response = await request(app).get('/api/health').expect(200);

    expect(response.body.data.status).toBe('ok');
    expect(response.body.data.database).toBe('connected');
  });

  it('404s unknown routes with the standard error envelope', async () => {
    const response = await request(app).get('/api/does-not-exist').expect(404);

    expect(response.body).toEqual({
      success: false,
      error: { code: 'NOT_FOUND', message: expect.stringContaining('/api/does-not-exist') },
    });
  });

  it('does not leak the Express fingerprint header', async () => {
    const response = await request(app).get('/api/health');

    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('sets security headers from helmet', async () => {
    const response = await request(app).get('/api/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });
});
