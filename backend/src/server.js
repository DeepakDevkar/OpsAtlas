import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { getEnv } from './config/env.js';

async function startServer() {
  const { jwtSecret, port } = getEnv();

  try {
    if (typeof jwtSecret !== 'string' || jwtSecret.length < 32) {
      throw new Error('JWT_SECRET must be configured with at least 32 characters');
    }

    try {
      await connectDatabase();
      console.log('MongoDB connection established');
    } catch (error) {
      console.warn(`MongoDB connection unavailable: ${error.message}`);
    }

    const app = createApp();
    const server = app.listen(port, () => {
      console.log(`OpsAtlas API listening on http://localhost:${port}`);
    });

    const shutdown = async () => {
      server.close(async () => {
        const { disconnectDatabase } = await import('./config/database.js');
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  } catch (error) {
    console.error(`Unable to start OpsAtlas API: ${error.message}`);
    process.exit(1);
  }
}

startServer();
