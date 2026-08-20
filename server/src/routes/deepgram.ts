import type { FastifyPluginAsync } from 'fastify';
import { createEphemeralDeepgramKey } from '../services/deepgram.js';

const deepgramRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get('/api/deepgram/token', async (_request, reply) => {
    try {
      const token = await createEphemeralDeepgramKey();
      return reply.send(token);
    } catch (err) {
      fastify.log.error(err);
      return reply.status(503).send({ error: 'Deepgram token unavailable' });
    }
  });
};

export default deepgramRoute;
