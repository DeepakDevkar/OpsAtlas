import dotenv from 'dotenv';

dotenv.config();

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
