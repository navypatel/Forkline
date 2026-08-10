import MenuItem from '../models/MenuItem.js';
import ApiError from '../utils/ApiError.js';

/**
 * Read-side of the catalogue. Query construction lives here (not in the
 * controller) so the same filters can be reused by any future caller — a
 * GraphQL resolver, an admin CLI, a scheduled report.
 */

/**
 * @param {{ category?: string, search?: string, vegetarian?: boolean, includeUnavailable?: boolean, page?: number, limit?: number }} filters
 */
export async function listMenuItems(filters = {}) {
  const { category, search, vegetarian, includeUnavailable = false, page = 1, limit = 50 } = filters;

  const query = {};
  if (!includeUnavailable) query.isAvailable = true;
  if (category) query.category = category;
  if (typeof vegetarian === 'boolean') query.isVegetarian = vegetarian;
  if (search) {
    // Escaped so a user typing "50% off (!)" cannot become a runaway regex.
    const safe = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(safe, 'i');
    query.$or = [{ name: pattern }, { description: pattern }, { tags: pattern }];
  }

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    MenuItem.find(query).sort({ category: 1, name: 1 }).skip(skip).limit(limit).lean({ virtuals: false }),
    MenuItem.countDocuments(query),
  ]);

  return {
    items: items.map(serializeLean),
    meta: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasNextPage: skip + items.length < total,
    },
  };
}

export async function getMenuItemById(id) {
  const item = await MenuItem.findById(id).lean({ virtuals: false });
  if (!item) throw ApiError.notFound('Menu item not found');
  return serializeLean(item);
}

/** Distinct categories with a count, for the UI filter bar. */
export async function listCategories() {
  const rows = await MenuItem.aggregate([
    { $match: { isAvailable: true } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);

  return rows.map((row) => ({ category: row._id, count: row.count }));
}

/**
 * Fetches the menu items referenced by a cart and asserts every one of them
 * can actually be ordered. Returns a Map for O(1) lookup by the caller.
 *
 * @param {string[]} ids
 * @returns {Promise<Map<string, any>>}
 */
export async function getOrderableItemsMap(ids) {
  const items = await MenuItem.find({ _id: { $in: ids } }).lean({ virtuals: false });
  const byId = new Map(items.map((item) => [item._id.toString(), item]));

  const missing = ids.filter((id) => !byId.has(id));
  if (missing.length) {
    throw ApiError.unprocessable(
      'Some items in your cart no longer exist on the menu',
      missing.map((id) => ({ path: `items.${id}`, message: 'Menu item not found' }))
    );
  }

  const unavailable = items.filter((item) => !item.isAvailable);
  if (unavailable.length) {
    throw ApiError.unprocessable(
      'Some items in your cart are currently unavailable',
      unavailable.map((item) => ({
        path: `items.${item._id.toString()}`,
        message: `"${item.name}" is sold out right now`,
      }))
    );
  }

  return byId;
}

function serializeLean(doc) {
  const { _id, __v, ...rest } = doc;
  return { id: _id.toString(), ...rest, price: rest.priceMinor / 100 };
}

export default { listMenuItems, getMenuItemById, listCategories, getOrderableItemsMap };
