import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { generateSuggestion } from '../services/groq.js';
import { normalizeConversation } from '../services/conversation.js';
import { nanoid } from '../utils/nanoid.js';

const conversationTurnSchema = z.object({
  role: z.enum(['user', 'assistant', 'other']),
  content: z.string().min(1).max(2000),
  speakerName: z.string().optional(),
});

const aiRequestSchema = z.object({
  conversation: z.array(conversationTurnSchema).max(20),
  currentSpeaker: z
    .object({
      id: z.string().optional(),
      name: z.string(),
      isLocal: z.boolean(),
    })
    .optional(),
  userPreferences: z.object({
    language: z.string().default('English'),
    style: z.string().default('Friendly'),
    replyLength: z.string().default('Short'),
    englishCoachMode: z.boolean().default(false),
  }),
  latestMessage: z.string().min(1).max(2000),
});

const aiRoute: FastifyPluginAsync = async (fastify) => {
  fastify.post('/api/ai/suggestion', async (request, reply) => {
    const parsed = aiRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid request', details: parsed.error.flatten() });
    }

    const data = parsed.data;
    const normalized = { ...data, conversation: normalizeConversation(data.conversation) };

    const controller = new AbortController();
    request.raw.on('close', () => controller.abort());

    try {
      const suggestion = await generateSuggestion(normalized, controller.signal);
      return reply.send({
        requestId: nanoid(),
        ...suggestion,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI generation failed';
      if (message === 'Request aborted') {
        return reply.status(499).send({ error: 'Request cancelled' });
      }
      fastify.log.error(err);
      return reply.status(503).send({ error: 'AI service unavailable', message });
    }
  });
};

export default aiRoute;
