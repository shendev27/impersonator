import { randomUUID } from 'crypto';
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import { getDb } from '../db/client';
import { config } from '../config';

interface PackRow {
  id: string;
  name: string;
  category: string;
  is_default: number;
  created_by: string | null;
  created_at: number;
}

interface PairRow {
  id: string;
  pack_id: string;
  primary_word: string;
  alternate_word: string | null;
}

function toPackResponse(row: PackRow) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    isDefault: row.is_default === 1,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

function requireAdmin(request: FastifyRequest, reply: FastifyReply): boolean {
  const adminToken = config.adminToken || process.env.ADMIN_TOKEN || '';
  const token = request.headers['x-admin-token'];
  if (!adminToken || token !== adminToken) {
    reply.code(401).send({ error: 'UNAUTHORIZED', message: 'Invalid admin token' });
    return false;
  }
  return true;
}

const packsRoutes: FastifyPluginAsync = async (fastify) => {
  // ── Public read routes ────────────────────────────────────────────────────

  fastify.get('/', async () => {
    const rows = getDb()
      .prepare<[], PackRow>('SELECT * FROM word_packs ORDER BY is_default DESC, name ASC')
      .all();
    return { packs: rows.map(toPackResponse) };
  });

  fastify.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const pack = getDb()
      .prepare<[string], PackRow>('SELECT * FROM word_packs WHERE id = ?')
      .get(request.params.id);
    if (!pack) return reply.code(404).send({ error: 'PACK_NOT_FOUND' });
    return { pack: toPackResponse(pack) };
  });

  fastify.get<{ Params: { id: string } }>('/:id/pairs', async (request, reply) => {
    const db = getDb();
    const pack = db
      .prepare<[string], PackRow>('SELECT * FROM word_packs WHERE id = ?')
      .get(request.params.id);
    if (!pack) return reply.code(404).send({ error: 'PACK_NOT_FOUND' });

    const pairs = db
      .prepare<[string], PairRow>('SELECT * FROM word_pairs WHERE pack_id = ? ORDER BY id')
      .all(request.params.id);

    return {
      pack: toPackResponse(pack),
      pairs: pairs.map((p) => ({
        id: p.id,
        packId: p.pack_id,
        primaryWord: p.primary_word,
        alternateWord: p.alternate_word ?? null,
      })),
    };
  });

  // ── Admin write routes ────────────────────────────────────────────────────

  fastify.post<{ Body: { name: string; category: string } }>(
    '/',
    {
      schema: {
        body: {
          type: 'object',
          required: ['name', 'category'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 60 },
            category: { type: 'string', minLength: 1, maxLength: 60 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) return;
      const { name, category } = request.body;
      const id = `pack-${randomUUID()}`;
      const now = Date.now();
      getDb()
        .prepare('INSERT INTO word_packs (id, name, category, is_default, created_by, created_at) VALUES (?, ?, ?, 0, NULL, ?)')
        .run(id, name.trim(), category.trim(), now);
      return reply.code(201).send({ id, name: name.trim(), category: category.trim(), isDefault: false, createdBy: null, createdAt: now });
    },
  );

  fastify.put<{ Params: { id: string }; Body: { name?: string; category?: string } }>(
    '/:id',
    {
      schema: {
        body: {
          type: 'object',
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 60 },
            category: { type: 'string', minLength: 1, maxLength: 60 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) return;
      const db = getDb();
      const pack = db
        .prepare<[string], PackRow>('SELECT * FROM word_packs WHERE id = ?')
        .get(request.params.id);
      if (!pack) return reply.code(404).send({ error: 'PACK_NOT_FOUND' });

      const name = request.body.name?.trim() ?? pack.name;
      const category = request.body.category?.trim() ?? pack.category;
      db.prepare('UPDATE word_packs SET name = ?, category = ? WHERE id = ?').run(name, category, pack.id);
      return { ...toPackResponse(pack), name, category };
    },
  );

  fastify.delete<{ Params: { id: string } }>('/:id', async (request, reply) => {
    if (!requireAdmin(request, reply)) return;
    const db = getDb();
    const pack = db
      .prepare<[string], PackRow>('SELECT * FROM word_packs WHERE id = ?')
      .get(request.params.id);
    if (!pack) return reply.code(404).send({ error: 'PACK_NOT_FOUND' });
    if (pack.is_default) return reply.code(409).send({ error: 'CANNOT_DELETE_DEFAULT', message: 'Default packs cannot be deleted' });

    db.prepare('DELETE FROM word_packs WHERE id = ?').run(pack.id);
    return reply.code(204).send();
  });

  fastify.post<{ Params: { id: string }; Body: { primaryWord: string; alternateWord?: string | null } }>(
    '/:id/pairs',
    {
      schema: {
        body: {
          type: 'object',
          required: ['primaryWord'],
          properties: {
            primaryWord: { type: 'string', minLength: 1, maxLength: 100 },
            alternateWord: { type: ['string', 'null'], maxLength: 100 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) return;
      const db = getDb();
      const pack = db
        .prepare<[string], PackRow>('SELECT * FROM word_packs WHERE id = ?')
        .get(request.params.id);
      if (!pack) return reply.code(404).send({ error: 'PACK_NOT_FOUND' });

      const id = randomUUID();
      const { primaryWord, alternateWord = null } = request.body;
      db.prepare('INSERT INTO word_pairs (id, pack_id, primary_word, alternate_word) VALUES (?, ?, ?, ?)')
        .run(id, pack.id, primaryWord.trim(), alternateWord?.trim() ?? null);
      return reply.code(201).send({ id, packId: pack.id, primaryWord: primaryWord.trim(), alternateWord: alternateWord?.trim() ?? null });
    },
  );

  fastify.delete<{ Params: { id: string; pairId: string } }>('/:id/pairs/:pairId', async (request, reply) => {
    if (!requireAdmin(request, reply)) return;
    const db = getDb();
    const pair = db
      .prepare<[string, string], PairRow>('SELECT * FROM word_pairs WHERE id = ? AND pack_id = ?')
      .get(request.params.pairId, request.params.id);
    if (!pair) return reply.code(404).send({ error: 'PAIR_NOT_FOUND' });

    db.prepare('DELETE FROM word_pairs WHERE id = ?').run(pair.id);
    return reply.code(204).send();
  });
};

export default packsRoutes;
