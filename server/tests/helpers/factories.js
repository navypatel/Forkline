import MenuItem from '../../src/models/MenuItem.js';

/**
 * Test data builders.
 *
 * Each helper takes overrides so a test only states the fields it actually
 * cares about — the assertion reads as the scenario, not as fixture noise.
 */

let sequence = 0;

export function buildMenuItemPayload(overrides = {}) {
  sequence += 1;
  return {
    name: `Test Dish ${sequence}`,
    slug: `test-dish-${sequence}`,
    description: 'A dependable dish that exists purely for assertions.',
    priceMinor: 20000, // ₹200.00
    currency: 'INR',
    imageUrl: 'https://example.com/dish.jpg',
    category: 'pizza',
    tags: ['test'],
    isVegetarian: true,
    spiceLevel: 0,
    preparationMinutes: 15,
    rating: 4.5,
    isAvailable: true,
    ...overrides,
  };
}

export async function createMenuItem(overrides = {}) {
  return MenuItem.create(buildMenuItemPayload(overrides));
}

export async function createMenuItems(count, overrides = {}) {
  const items = [];
  for (let index = 0; index < count; index += 1) {
    // Sequential: each call needs its own unique slug from the counter.
    // eslint-disable-next-line no-await-in-loop
    items.push(await createMenuItem(overrides));
  }
  return items;
}

export function buildDeliveryDetails(overrides = {}) {
  return {
    name: 'Aarav Sharma',
    phone: '+91 98765 43210',
    address: '221B Linking Road, Bandra West, Mumbai',
    city: 'Mumbai',
    postalCode: '400050',
    instructions: 'Ring the bell twice',
    ...overrides,
  };
}

export function buildOrderPayload(menuItems, overrides = {}) {
  return {
    items: menuItems.map((item) => ({
      menuItemId: item._id?.toString() ?? item.id,
      quantity: 1,
    })),
    delivery: buildDeliveryDetails(),
    ...overrides,
  };
}

export default {
  buildMenuItemPayload,
  createMenuItem,
  createMenuItems,
  buildDeliveryDetails,
  buildOrderPayload,
};
