export const env = {
  PORT: parseInt(process.env.PORT ?? '3000', 10),
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  GROQ_API_KEY: process.env.GROQ_API_KEY ?? '',
  GROQ_MODEL: process.env.GROQ_MODEL ?? 'llama-3.3-70b-versatile',
  DEEPGRAM_API_KEY: process.env.DEEPGRAM_API_KEY ?? '',
  ALLOWED_ORIGINS: (process.env.ALLOWED_ORIGINS ?? '').split(',').filter(Boolean),
  API_SECRET: process.env.API_SECRET ?? '',
};

export function validateEnv(): void {
  const warnings: string[] = [];
  if (!env.GROQ_API_KEY) warnings.push('GROQ_API_KEY is not set');
  if (!env.DEEPGRAM_API_KEY) warnings.push('DEEPGRAM_API_KEY is not set');
  if (!env.API_SECRET) warnings.push('API_SECRET is not set — using empty secret');
  if (warnings.length > 0) {
    console.warn('[Wingman] Environment warnings:', warnings.join(', '));
  }
}
