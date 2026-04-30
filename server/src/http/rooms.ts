import type { FastifyPluginAsync } from 'fastify';
import type { GameSettings } from '@imposter/shared';
import { getSession } from '../state/sessionStore';
import { createRoom, getRoom, MAX_PLAYERS } from '../state/roomStore';

const roomsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post<{ Body: { token: string; settings?: Partial<GameSettings> } }>(
    '/',
    {
      schema: {
        body: {
          type: 'object',
          required: ['token'],
          properties: {
            token: { type: 'string' },
            settings: {
              type: 'object',
              properties: {
                packId: { type: 'string' },
                imposterMode: { type: 'string', enum: ['no_word', 'alt_word'] },
                discussionSeconds: { type: 'number', minimum: 30, maximum: 600 },
                votingSeconds: { type: 'number', minimum: 30, maximum: 300 },
              },
              additionalProperties: false,
            },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const { token, settings } = request.body;
      const session = getSession(token);
      if (!session) {
        return reply.code(401).send({ error: 'INVALID_TOKEN', message: 'Invalid or expired session' });
      }
      const room = createRoom(session.playerId, settings);
      return { code: room.code };
    },
  );

  fastify.get<{ Params: { code: string } }>('/:code', async (request, reply) => {
    const room = getRoom(request.params.code.toUpperCase());
    if (!room) return reply.code(404).send({ error: 'ROOM_NOT_FOUND' });
    return {
      code: room.code,
      playerCount: Object.keys(room.players).length,
      phase: room.phase,
      joinable: room.phase === 'lobby' && Object.keys(room.players).length < MAX_PLAYERS,
    };
  });
};

export default roomsRoutes;
