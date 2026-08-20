export const aiResponseSchema = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    followUp: { type: 'string' },
    smartPhrase: { type: 'string' },
    topic: { type: 'string' },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    englishCorrection: {
      type: 'object',
      properties: {
        original: { type: 'string' },
        corrected: { type: 'string' },
        natural: { type: 'string' },
      },
      required: ['original', 'corrected', 'natural'],
    },
  },
  required: ['reply', 'followUp', 'smartPhrase', 'topic', 'confidence'],
  additionalProperties: false,
} as const;

export type AIResponseSchema = {
  reply: string;
  followUp: string;
  smartPhrase: string;
  topic: string;
  confidence: number;
  englishCorrection?: {
    original: string;
    corrected: string;
    natural: string;
  };
};

export function validateAIResponse(data: unknown): data is AIResponseSchema {
  if (typeof data !== 'object' || data === null) return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.reply === 'string' &&
    typeof obj.followUp === 'string' &&
    typeof obj.smartPhrase === 'string' &&
    typeof obj.topic === 'string' &&
    typeof obj.confidence === 'number'
  );
}
