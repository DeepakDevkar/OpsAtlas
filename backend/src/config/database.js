import mongoose from 'mongoose';
import { getEnv } from './env.js';

export async function connectDatabase() {
  const { mongodbUri } = getEnv();

  if (!mongodbUri) {
    throw new Error('MONGODB_URI is required');
  }

  await mongoose.connect(mongodbUri);
  return mongoose.connection;
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
