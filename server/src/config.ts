import * as dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT ?? '3001', 10),
  databasePath: process.env.DATABASE_PATH ?? './data/imposter.db',
  adminToken: process.env.ADMIN_TOKEN ?? '',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  nodeEnv: process.env.NODE_ENV ?? 'development',
} as const;

export type Config = typeof config;
