import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { env, validateEnv } from './config/env.js';
import rateLimitPlugin from './middleware/rateLimit.js';
import healthRoute from './routes/health.js';
import aiRoute from './routes/ai.js';
import deepgramRoute from './routes/deepgram.js';

validateEnv();

const server = Fastify({
  logger: {
    level: env.NODE_ENV === 'development' ? 'info' : 'warn',
    transport:
      env.NODE_ENV === 'development'
        ? { target: 'pino-pretty', options: { colorize: true } }
        : undefined,
  },
});

async function main(): Promise<void> {
  await server.register(cors, {
    origin: (origin, cb) => {
      if (!origin) { cb(null, true); return; }
      const isChrome = origin.startsWith('chrome-extension://');
      const isAllowed = env.ALLOWED_ORIGINS.some((o) => origin.startsWith(o));
      if (isChrome || isAllowed || env.NODE_ENV === 'development') {
        cb(null, true);
      } else {
        cb(new Error('Not allowed by CORS'), false);
      }
    },
    methods: ['GET', 'POST', 'OPTIONS'],
  });

  await server.register(rateLimitPlugin);
  await server.register(healthRoute);
  await server.register(aiRoute);
  await server.register(deepgramRoute);

  await server.listen({ port: env.PORT, host: '0.0.0.0' });
  console.log(`[Wingman] Server running on http://localhost:${env.PORT}`);
}

main().catch((err) => {
  console.error('[Wingman] Fatal error:', err);
  process.exit(1);
});
