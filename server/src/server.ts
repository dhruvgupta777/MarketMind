import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

async function startServer(): Promise<void> {
  await connectDatabase(env.MONGODB_URI);

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info('MarketMind server listening', {
      port: env.PORT,
      environment: env.NODE_ENV,
      clientOrigin: env.CLIENT_ORIGIN,
    });
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}; shutting down MarketMind server gracefully`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void startServer();
