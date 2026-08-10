import { createServer } from 'node:http';
import env from './config/env.js';
import logger from './utils/logger.js';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { initRealtime, closeRealtime } from './realtime/socket.js';
import { resumeActiveOrders, stopAllProgressions } from './services/orderProgress.service.js';

/**
 * Process entrypoint: connect, listen, and wire up graceful shutdown.
 * All composition happens here; every other module stays importable in tests.
 */
async function bootstrap() {
  await connectDatabase();

  const app = createApp();
  const httpServer = createServer(app);

  initRealtime(httpServer);

  // Pick up any orders left mid-flight by a previous process.
  await resumeActiveOrders();

  httpServer.listen(env.PORT, () => {
    logger.info(`API listening on http://localhost:${env.PORT}`, { env: env.NODE_ENV });
  });

  const shutdown = async (signal) => {
    logger.info(`${signal} received — shutting down`);
    stopAllProgressions();

    // Force-exit if a socket refuses to drain, so a container doesn't hang.
    const forceExit = setTimeout(() => {
      logger.error('Graceful shutdown timed out — forcing exit');
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    try {
      await closeRealtime();
      await new Promise((resolve) => httpServer.close(resolve));
      await disconnectDatabase();
      logger.info('Shutdown complete');
      process.exit(0);
    } catch (error) {
      logger.error('Error during shutdown', { message: error.message });
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', { reason: String(reason) });
  });
  process.on('uncaughtException', (error) => {
    // An uncaught exception leaves the process in an unknown state — log and die.
    logger.error('Uncaught exception', { message: error.message, stack: error.stack });
    process.exit(1);
  });

  return httpServer;
}

bootstrap().catch((error) => {
  logger.error('Failed to start server', { message: error.message, stack: error.stack });
  process.exit(1);
});
