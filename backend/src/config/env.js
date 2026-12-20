import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../');
dotenv.config({ path: resolve(repositoryRoot, '.env') });

export function getEnv() {
  const port = Number(process.env.PORT || 5000);

  return {
    mongodbUri: process.env.MONGODB_URI,
    jwtSecret: process.env.JWT_SECRET,
    nodeEnv: process.env.NODE_ENV || 'development',
    port: Number.isInteger(port) && port > 0 ? port : 5000,
    clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  };
}
