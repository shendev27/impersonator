import Fastify from 'fastify';
import cors from '@fastify/cors';
import { config } from './config';
import { getDb } from './db/client';
import { runMigrations } from './db/migrations';
import { seedDefaultPacks } from './db/seed';
import sessionRoutes from './http/session';
import packsRoutes from './http/packs';
import roomsRoutes from './http/rooms';
import { setupGateway } from './ws/gateway';
import { startIdleSweeper } from './state/roomStore';

async function main(): Promise<void> {
  const fastify = Fastify({
    logger: { level: config.nodeEnv === 'production' ? 'info' : 'debug' },
  });

  fastify.register(cors, {
    origin: config.corsOrigin,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  fastify.get('/health', async () => ({ status: 'ok' }));
  fastify.register(sessionRoutes);
  fastify.register(packsRoutes, { prefix: '/packs' });
  fastify.register(roomsRoutes, { prefix: '/rooms' });

  const db = getDb();
  runMigrations(db);
  seedDefaultPacks(db);

  // Attach Socket.IO before listen so it captures the upgrade events
  setupGateway(fastify.server, config.corsOrigin);
  startIdleSweeper();

  await fastify.listen({ port: config.port, host: '0.0.0.0' });
}

main().catch((err: unknown) => {
  console.error('Fatal:', err);
  process.exit(1);
});
