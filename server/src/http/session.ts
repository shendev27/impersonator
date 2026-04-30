import type { FastifyPluginAsync } from 'fastify';
import { createSession } from '../state/sessionStore';

interface CreateSessionBody {
  displayName: string;
}

const sessionRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post<{ Body: CreateSessionBody }>(
    '/session',
    {
      schema: {
        body: {
          type: 'object',
          required: ['displayName'],
          properties: {
            displayName: { type: 'string', minLength: 1, maxLength: 30 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request) => {
      const { displayName } = request.body;
      const session = createSession(displayName.trim());
      return { playerId: session.playerId, token: session.token, displayName: session.displayName };
    },
  );
};

export default sessionRoutes;
