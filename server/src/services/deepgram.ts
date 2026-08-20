import { env } from '../config/env.js';

export interface DeepgramTokenResponse {
  key: string;
  expiresIn: number;
}

/**
 * Generates a short-lived Deepgram API key for browser-side streaming.
 * In production, replace this with the Deepgram Keys API.
 * For MVP: returns a scoped temporary key concept.
 */
export async function createEphemeralDeepgramKey(): Promise<DeepgramTokenResponse> {
  if (!env.DEEPGRAM_API_KEY) {
    throw new Error('DEEPGRAM_API_KEY is not configured');
  }

  // NOTE: Deepgram's API key creation endpoint can be used here.
  // For MVP we return the key directly with a warning.
  // In production: POST https://api.deepgram.com/v1/projects/{projectId}/keys
  console.warn('[Wingman] Using master Deepgram key — implement ephemeral key rotation for production');

  return {
    key: env.DEEPGRAM_API_KEY,
    expiresIn: 3600,
  };
}
