import Groq from 'groq-sdk';
import { env } from '../config/env.js';
import { validateAIResponse, type AIResponseSchema } from '../../../shared/schemas/aiResponse.schema.js';
import { buildSystemPrompt, buildUserPrompt } from './promptEngine.js';
import type { AISuggestionRequest } from '../../../shared/types/aiResponse.js';

let groqClient: Groq | null = null;

function getGroqClient(): Groq {
  if (!groqClient) {
    if (!env.GROQ_API_KEY) {
      throw new Error('GROQ_API_KEY is not configured');
    }
    groqClient = new Groq({ apiKey: env.GROQ_API_KEY });
  }
  return groqClient;
}

const AI_RESPONSE_SCHEMA = {
  type: 'object' as const,
  properties: {
    reply: { type: 'string' },
    followUp: { type: 'string' },
    smartPhrase: { type: 'string' },
    topic: { type: 'string' },
    confidence: { type: 'number' },
  },
  required: ['reply', 'followUp', 'smartPhrase', 'topic', 'confidence'],
  additionalProperties: false,
};

export async function generateSuggestion(
  request: AISuggestionRequest,
  signal?: AbortSignal,
): Promise<AIResponseSchema> {
  const client = getGroqClient();

  const systemPrompt = buildSystemPrompt(request.userPreferences);
  const userPrompt = buildUserPrompt(
    request.conversation,
    request.latestMessage,
    request.currentSpeaker,
  );

  console.log('[Wingman] AI request started');

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      if (signal?.aborted) throw new Error('Request aborted');

      const completion = await client.chat.completions.create(
        {
          model: env.GROQ_MODEL,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.7,
          max_tokens: 512,
        },
        { signal },
      );

      const raw = completion.choices[0]?.message?.content;
      if (!raw) throw new Error('Empty response from Groq');

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new Error(`Invalid JSON from Groq: ${raw.slice(0, 100)}`);
      }

      if (!validateAIResponse(parsed)) {
        throw new Error('AI response failed schema validation');
      }

      console.log('[Wingman] AI response received');
      return parsed;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (signal?.aborted || lastError.message === 'Request aborted') throw lastError;
      if (attempt < 3) {
        console.warn(`[Wingman] Groq attempt ${attempt} failed, retrying...`, lastError.message);
        await new Promise((r) => setTimeout(r, attempt * 500));
      }
    }
  }

  throw lastError ?? new Error('Groq request failed after retries');
}
