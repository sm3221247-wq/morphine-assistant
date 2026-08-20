import { describe, it, expect } from 'vitest';
import { validateAIResponse } from '../../shared/schemas/aiResponse.schema';

describe('validateAIResponse', () => {
  it('validates a correct response', () => {
    expect(validateAIResponse({
      reply: 'I am from India.',
      followUp: 'Where are you from?',
      smartPhrase: 'That is cool!',
      topic: 'Travel',
      confidence: 0.9,
    })).toBe(true);
  });

  it('rejects missing required fields', () => {
    expect(validateAIResponse({ reply: 'Hello' })).toBe(false);
  });

  it('rejects null', () => {
    expect(validateAIResponse(null)).toBe(false);
  });

  it('rejects non-object', () => {
    expect(validateAIResponse('string')).toBe(false);
  });

  it('accepts optional englishCorrection', () => {
    expect(validateAIResponse({
      reply: 'OK',
      followUp: 'Sure?',
      smartPhrase: 'Nice!',
      topic: 'General',
      confidence: 0.8,
      englishCorrection: { original: 'I am agree', corrected: 'I agree', natural: 'Yeah totally' },
    })).toBe(true);
  });
});
