import mongoose from 'mongoose';
import env from './env.js';
import logger from '../utils/logger.js';

mongoose.set('strictQuery', true);

// Fail fast instead of buffering queries for 10s when Mongo is unreachable —
// a 500 with a clear message beats a request that silently hangs.
mongoose.set('bufferTimeoutMS', 5000);

/**
 * @param {string} [uri]
 * @returns {Promise<typeof mongoose>}
 */
export async function connectDatabase(uri = env.MONGO_URI) {
  if (mongoose.connection.readyState === 1) return mongoose;

  mongoose.connection.on('connected', () => logger.info('MongoDB connected'));
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
  mongoose.connection.on('error', (error) =>
    logger.error('MongoDB connection error', { message: error.message })
  );

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: 10,
    autoIndex: !env.isProduction, // build indexes explicitly in prod deploys
  });

  return mongoose;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState === 0) return;
  await mongoose.connection.close();
}

export default { connectDatabase, disconnectDatabase };
