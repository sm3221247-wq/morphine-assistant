import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ConversationEngine } from '../background/conversationEngine';
import type { Transcript } from '../../shared/types/transcript';

// Mock chrome APIs
vitestMockChrome(); // helper below

function makeTranscript(overrides: Partial<Transcript>): Transcript {
  return {
    id: 'test-1',
    source: 'remote',
    text: 'Hello there',
    timestamp: Date.now(),
    isFinal: true,
    confidence: 0.95,
    ...overrides,
  };
}

describe('ConversationEngine', () => {
  let engine: ConversationEngine;

  beforeEach(() => {
    engine = new ConversationEngine();
    vi.useFakeTimers();
  });

  it('ignores partial transcripts', () => {
    engine.addTranscript(makeTranscript({ isFinal: false, text: 'Hello' }));
    expect(engine.hasMeaningfulContext()).toBe(false);
  });

  it('ignores very short transcripts (< 2 words)', () => {
    engine.addTranscript(makeTranscript({ text: 'Hi', isFinal: true }));
    // Should not commit
    expect(engine.getContext()).toHaveLength(0);
  });

  it('deduplicates identical transcripts', () => {
    engine.addTranscript(makeTranscript({ text: 'How are you doing', isFinal: true }));
    vi.advanceTimersByTime(3000); // flush
    engine.addTranscript(makeTranscript({ text: 'How are you doing', isFinal: true }));
    vi.advanceTimersByTime(3000); // flush
    const ctx = engine.getContext();
    expect(ctx).toHaveLength(1);
  });

  it('accumulates remote fragments and flushes on sentence end', () => {
    engine.addTranscript(makeTranscript({ text: 'Where are you from', isFinal: true }));
    expect(engine.getContext()).toHaveLength(1); // not flushed yet (but pending is returned)
    engine.addTranscript(makeTranscript({ text: 'Are you from India?', isFinal: true }));
    // Ends with ? so should flush immediately
    const ctx = engine.getContext();
    expect(ctx).toHaveLength(1);
    expect(ctx[0].role).toBe('other');
  });

  it('flushes pending remote after timeout', () => {
    engine.addTranscript(makeTranscript({ text: 'That is really cool', isFinal: true }));
    vi.advanceTimersByTime(2600);
    const ctx = engine.getContext();
    expect(ctx).toHaveLength(1);
  });

  it('adds local transcripts as user role without triggering AI', () => {
    const trigger = engine.addTranscript(makeTranscript({ source: 'local', text: 'I am from India', isFinal: true }));
    expect(trigger).toBe(false);
    const ctx = engine.getContext();
    expect(ctx).toHaveLength(1);
    expect(ctx[0].role).toBe('user');
  });

  it('detects education topic', () => {
    engine.addTranscript(makeTranscript({ source: 'local', text: 'I study at university', isFinal: true }));
    expect(engine.getCurrentTopic()).toBe('Education');
  });

  it('resets all state', () => {
    engine.addTranscript(makeTranscript({ source: 'local', text: 'I am from India', isFinal: true }));
    engine.reset();
    expect(engine.hasMeaningfulContext()).toBe(false);
    expect(engine.getContext()).toHaveLength(0);
  });

  it('maintains rolling context window', () => {
    // Add more than CONTEXT_WINDOW_SIZE turns
    for (let i = 0; i < 10; i++) {
      engine.addTranscript(makeTranscript({
        source: 'local',
        text: `Message number ${i} is here`,
        isFinal: true,
        id: `t-${i}`,
      }));
    }
    const ctx = engine.getContext();
    expect(ctx.length).toBeLessThanOrEqual(6);
  });
});

function vitestMockChrome() {
  // No-op for unit tests that don't use Chrome APIs
  (globalThis as unknown as Record<string, unknown>).chrome = {
    storage: { local: { get: vi.fn((_, cb: any) => cb({})), set: vi.fn() } },
    runtime: { sendMessage: vi.fn(), onMessage: { addListener: vi.fn() } },
    tabs: { query: vi.fn(), sendMessage: vi.fn() },
  };
}
