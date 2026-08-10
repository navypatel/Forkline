import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

/**
 * An in-memory MongoDB gives the integration tests a REAL database — real
 * indexes, real unique constraints, real schema validation — with no external
 * dependency and no shared state between runs. Mocking Mongoose instead would
 * test the mock, not the schema.
 *
 * One mongod is shared by the whole run. Vitest resets the module graph for
 * each test file but `mongoose` is externalised (loaded once per process), so
 * a module-level `let` here would reset while the driver's connection did not
 * — that mismatch is exactly what "openUri() on an active connection" means.
 * Parking the handle on `globalThis` keeps the two in step, and starting one
 * server instead of six removes ~5s of startup per file.
 */
const SERVER_KEY = Symbol.for('food-order-management.test.mongod');

async function getSharedServer() {
  if (!globalThis[SERVER_KEY]) {
    globalThis[SERVER_KEY] = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  }
  return globalThis[SERVER_KEY];
}

export async function connectTestDatabase() {
  if (mongoose.connection.readyState === 1) return;
  const server = await getSharedServer();
  await mongoose.connect(server.getUri(), { dbName: 'test' });
}

/** Wipe every collection between tests so each one starts from a known state. */
export async function clearTestDatabase() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
}

/**
 * Drops the data and releases the client, but deliberately leaves the mongod
 * process running for the next test file. mongodb-memory-server stops it on
 * process exit.
 */
export async function disconnectTestDatabase() {
  if (mongoose.connection.readyState === 0) return;
  await mongoose.connection.dropDatabase().catch(() => {});
  await mongoose.disconnect();
}

export default { connectTestDatabase, clearTestDatabase, disconnectTestDatabase };
