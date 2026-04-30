import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { createServer } from 'http';
import { io as ioClient, type Socket as ClientSocket } from 'socket.io-client';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { setupGateway } from '../gateway';
import { runMigrations } from '../../db/migrations';
import { seedDefaultPacks } from '../../db/seed';
import { getDb } from '../../db/client';

async function buildApp() {
  const fastify = Fastify({ logger: false });
  await fastify.register(cors, { origin: '*' });
  fastify.register((await import('../../http/session')).default);
  fastify.register((await import('../../http/rooms')).default, { prefix: '/rooms' });
  runMigrations(getDb());
  seedDefaultPacks(getDb());
  setupGateway(fastify.server, '*');
  await fastify.listen({ port: 0, host: '127.0.0.1' });
  const port = (fastify.server.address() as { port: number }).port;
  return { fastify, port };
}

async function post<T = Record<string, string>>(port: number, path: string, body: unknown): Promise<T> {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json() as Promise<T>;
}

function connect(port: number, token: string, roomCode: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const s = ioClient(`http://127.0.0.1:${port}`, {
      query: { token, roomCode },
      transports: ['websocket'],
    });
    s.once('room:state', () => resolve(s));
    s.once('connect_error', reject);
    setTimeout(() => reject(new Error('connect timeout')), 3000);
  });
}

function waitFor(socket: ClientSocket, event: string, ms = 3000): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout: ${event}`)), ms);
    socket.once(event, payload => { clearTimeout(t); resolve(payload); });
  });
}

function noEvent(socket: ClientSocket, event: string, ms = 300): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    socket.once(event, () => { clearTimeout(t); reject(new Error(`unexpected ${event}`)); });
  });
}

let fastify: Awaited<ReturnType<typeof buildApp>>['fastify'];
let port: number;
let sock1: ClientSocket, sock2: ClientSocket, sock3: ClientSocket;

beforeAll(async () => {
  ({ fastify, port } = await buildApp());

  const [s1, s2, s3] = await Promise.all([
    post(port, '/session', { displayName: 'Alice' }),
    post(port, '/session', { displayName: 'Bob' }),
    post(port, '/session', { displayName: 'Carol' }),
  ]);

  const { code } = await post(port, '/rooms', { token: s1.token });

  [sock1, sock2, sock3] = await Promise.all([
    connect(port, s1.token, code),
    connect(port, s2.token, code),
    connect(port, s3.token, code),
  ]);

  // Start game to get into discussion phase
  sock1.emit('player:ready', { ready: true });
  sock2.emit('player:ready', { ready: true });
  sock3.emit('player:ready', { ready: true });
  await new Promise(r => setTimeout(r, 50));

  const phaseP = waitFor(sock1, 'phase:changed');
  sock1.emit('host:start_game', { packId: 'pack-everyday' });
  await phaseP;
  await new Promise(r => setTimeout(r, 100));
}, 15000);

afterAll(async () => {
  sock1?.disconnect(); sock2?.disconnect(); sock3?.disconnect();
  await fastify.close();
});

describe('chat', () => {
  // Drain the per-player flood window between tests
  beforeEach(() => new Promise(r => setTimeout(r, 600)));

  it('broadcasts a message during discussion', async () => {
    const recv = waitFor(sock2, 'chat:message');
    sock1.emit('chat:send', { text: 'Hello world' });
    const msg = await recv as { text: string; playerId: string };
    expect(msg.text).toBe('Hello world');
    expect(msg.playerId).toBeTruthy();
  });

  it('truncates messages over 200 chars', async () => {
    const long = 'x'.repeat(300);
    const recv = waitFor(sock2, 'chat:message');
    sock1.emit('chat:send', { text: long });
    const msg = await recv as { text: string };
    expect(msg.text.length).toBeLessThanOrEqual(200);
  });

  it('blocks empty messages', async () => {
    sock1.emit('chat:send', { text: '   ' });
    await noEvent(sock2, 'chat:message');
  });

  it('flood-limits to 1 message per 500ms', async () => {
    // Drain the flood window first
    await new Promise(r => setTimeout(r, 600));
    const recv = waitFor(sock2, 'chat:message');
    sock1.emit('chat:send', { text: 'first' });
    await recv;
    // Second message within 500ms should be silently dropped
    sock1.emit('chat:send', { text: 'flood' });
    await noEvent(sock2, 'chat:message', 400);
  });

  it('allows message again after flood window expires', async () => {
    await new Promise(r => setTimeout(r, 600));
    const recv = waitFor(sock2, 'chat:message');
    sock1.emit('chat:send', { text: 'after window' });
    const msg = await recv as { text: string };
    expect(msg.text).toBe('after window');
  });

  it('blocks chat in lobby phase', async () => {
    // Connect a fresh room in lobby
    const s = await post(port, '/session', { displayName: 'Dave' });
    const { code } = await post(port, '/rooms', { token: s.token });
    const sock = await connect(port, s.token, code);
    sock.emit('chat:send', { text: 'lobby chat' });
    await noEvent(sock, 'chat:message');
    sock.disconnect();
  });
});
