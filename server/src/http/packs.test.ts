import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import packsRoutes from './packs';
import { runMigrations } from '../db/migrations';
import { seedDefaultPacks } from '../db/seed';
import { getDb } from '../db/client';

const ADMIN = 'test-admin-secret';

async function buildApp(): Promise<{ fastify: FastifyInstance; base: string }> {
  process.env.ADMIN_TOKEN = ADMIN;

  const fastify = Fastify({ logger: false });
  await fastify.register(cors, { origin: '*' });
  fastify.register(packsRoutes, { prefix: '/packs' });
  runMigrations(getDb());
  seedDefaultPacks(getDb());
  await fastify.listen({ port: 0, host: '127.0.0.1' });
  const port = (fastify.server.address() as { port: number }).port;
  return { fastify, base: `http://127.0.0.1:${port}` };
}

type FetchOpts = { method?: string; body?: unknown; admin?: boolean };

let fastify: FastifyInstance;
let base: string;

function req(path: string, opts: FetchOpts = {}) {
  const { method = 'GET', body, admin = false } = opts;
  return fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(admin ? { 'x-admin-token': ADMIN } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

beforeAll(async () => {
  ({ fastify, base } = await buildApp());
}, 10000);

afterAll(async () => { await fastify.close(); });

describe('GET /packs', () => {
  it('returns default packs', async () => {
    const res = await req('/packs');
    expect(res.status).toBe(200);
    const body = await res.json() as { packs: { id: string }[] };
    expect(body.packs.length).toBeGreaterThan(0);
  });
});

describe('Admin pack CRUD', () => {
  let packId: string;

  it('rejects unauthenticated POST', async () => {
    const res = await req('/packs', { method: 'POST', body: { name: 'X', category: 'Y' } });
    expect(res.status).toBe(401);
  });

  it('creates a pack', async () => {
    const res = await req('/packs', { method: 'POST', body: { name: 'Test Pack', category: 'Testing' }, admin: true });
    expect(res.status).toBe(201);
    const body = await res.json() as { id: string; name: string };
    expect(body.name).toBe('Test Pack');
    packId = body.id;
  });

  it('updates a pack', async () => {
    const res = await req(`/packs/${packId}`, { method: 'PUT', body: { name: 'Renamed' }, admin: true });
    expect(res.status).toBe(200);
    const body = await res.json() as { name: string };
    expect(body.name).toBe('Renamed');
  });

  it('adds a pair to the pack', async () => {
    const res = await req(`/packs/${packId}/pairs`, {
      method: 'POST',
      body: { primaryWord: 'Apple', alternateWord: 'Pear' },
      admin: true,
    });
    expect(res.status).toBe(201);
    const body = await res.json() as { primaryWord: string; alternateWord: string };
    expect(body.primaryWord).toBe('Apple');
    expect(body.alternateWord).toBe('Pear');
  });

  it('lists pairs via GET', async () => {
    const res = await req(`/packs/${packId}/pairs`);
    expect(res.status).toBe(200);
    const body = await res.json() as { pairs: { primaryWord: string }[] };
    expect(body.pairs).toHaveLength(1);
    expect(body.pairs[0].primaryWord).toBe('Apple');
  });

  it('deletes a pair', async () => {
    const listRes = await req(`/packs/${packId}/pairs`);
    const { pairs } = await listRes.json() as { pairs: { id: string }[] };
    const pairId = pairs[0].id;

    const res = await req(`/packs/${packId}/pairs/${pairId}`, { method: 'DELETE', admin: true });
    expect(res.status).toBe(204);

    const afterRes = await req(`/packs/${packId}/pairs`);
    const after = await afterRes.json() as { pairs: unknown[] };
    expect(after.pairs).toHaveLength(0);
  });

  it('blocks deleting a default pack', async () => {
    const list = await (await req('/packs')).json() as { packs: { id: string; isDefault: boolean }[] };
    const defaultPack = list.packs.find(p => p.isDefault)!;
    const res = await req(`/packs/${defaultPack.id}`, { method: 'DELETE', admin: true });
    expect(res.status).toBe(409);
  });

  it('deletes the custom pack', async () => {
    const res = await req(`/packs/${packId}`, { method: 'DELETE', admin: true });
    expect(res.status).toBe(204);
  });
});
