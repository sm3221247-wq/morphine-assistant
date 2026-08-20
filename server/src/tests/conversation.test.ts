import { describe, it, expect } from 'vitest';
import { normalizeConversation, detectTopic } from '../services/conversation.js';

describe('normalizeConversation', () => {
  it('filters empty strings', () => {
    const result = normalizeConversation([
      { role: 'user', content: '' },
      { role: 'other', content: 'Hello there' },
    ]);
    expect(result).toHaveLength(1);
  });

  it('keeps last 6 turns', () => {
    const turns = Array.from({ length: 10 }, (_, i) => ({
      role: 'user' as const,
      content: `Message ${i}`,
    }));
    expect(normalizeConversation(turns)).toHaveLength(6);
  });
});

describe('detectTopic', () => {
  it('detects education', () => {
    expect(detectTopic([{ role: 'user', content: 'I study at university' }])).toBe('Education');
  });

  it('detects travel', () => {
    expect(detectTopic([{ role: 'other', content: 'Which country do you want to visit?' }])).toBe('Travel');
  });

  it('returns General as fallback', () => {
    expect(detectTopic([{ role: 'user', content: 'Nice weather today' }])).toBe('General');
  });
});
