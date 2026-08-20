import type { FastifyRequest, FastifyReply, FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import { env } from '../config/env.js';

declare module 'fastify' {
  interface FastifyRequest {
    isAuthenticated: boolean;
  }
}

const authPlugin: FastifyPluginAsync = async (fastify) => {
  fastify.decorateRequest('isAuthenticated', false);

  fastify.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    // Skip auth for health route
    if (request.routerPath === '/health') return;

    const secret = env.API_SECRET;
    if (!secret) return; // If no secret is configured, skip auth in dev

    const authHeader = request.headers['x-api-secret'];
    if (authHeader !== secret) {
      return reply.status(401).send({ error: 'Unauthorized' });
    }
    request.isAuthenticated = true;
  });
};

export default fp(authPlugin, { name: 'auth' });
