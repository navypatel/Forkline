import env from '../config/env.js';
import logger from '../utils/logger.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import MenuItem from '../models/MenuItem.js';
import { menuItems } from './menuItems.data.js';

/**
 * Idempotent seeder — safe to run repeatedly.
 *
 * Upserts by `slug` rather than dropping the collection, so re-seeding a
 * deployed environment never orphans the menuItemIds referenced by live orders.
 *
 * Usage:  npm run seed            (upsert)
 *         npm run seed -- --fresh (wipe the menu collection first)
 */
export async function seedMenu({ fresh = false } = {}) {
  if (fresh) {
    const { deletedCount } = await MenuItem.deleteMany({});
    logger.warn('Cleared menu collection', { deletedCount });
  }

  const operations = menuItems.map((item) => ({
    updateOne: {
      filter: { slug: item.slug },
      update: { $set: { currency: env.CURRENCY, ...item } },
      upsert: true,
    },
  }));

  const result = await MenuItem.bulkWrite(operations, { ordered: false });

  return {
    inserted: result.upsertedCount ?? 0,
    updated: result.modifiedCount ?? 0,
    total: await MenuItem.countDocuments(),
  };
}

// Only auto-run when executed directly (`node src/seed/seed.js`), never on import.
const isDirectRun = process.argv[1]?.replace(/\\/g, '/').endsWith('src/seed/seed.js');

if (isDirectRun) {
  const fresh = process.argv.includes('--fresh');

  connectDatabase()
    .then(() => seedMenu({ fresh }))
    .then((summary) => {
      logger.info('Menu seeded', summary);
      return disconnectDatabase();
    })
    .then(() => process.exit(0))
    .catch(async (error) => {
      logger.error('Seeding failed', { message: error.message });
      await disconnectDatabase().catch(() => {});
      process.exit(1);
    });
}

export default seedMenu;
