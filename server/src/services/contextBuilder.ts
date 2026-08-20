import type { AISuggestionRequest } from '../../../shared/types/aiResponse.js';

export interface BuiltContext {
  systemPrompt: string;
  userPrompt: string;
  conversationSummary: string;
}

export function buildConversationSummary(
  conversation: AISuggestionRequest['conversation'],
  maxTurns = 6,
): string {
  return conversation
    .slice(-maxTurns)
    .map((t) => `${t.speakerName ?? (t.role === 'user' ? 'Me' : 'Other')}: ${t.content}`)
    .join(' | ');
}
