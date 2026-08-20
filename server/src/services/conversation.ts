import type { AISuggestionRequest } from '../../../shared/types/aiResponse.js';

const MAX_CONTEXT_TURNS = 6;

export function normalizeConversation(
  rawTurns: AISuggestionRequest['conversation'],
): AISuggestionRequest['conversation'] {
  return rawTurns
    .filter((t) => t.content.trim().length > 0)
    .slice(-MAX_CONTEXT_TURNS);
}

export function detectTopic(turns: AISuggestionRequest['conversation']): string {
  // Lightweight topic detection — in future can use NLP
  const lastMessages = turns.slice(-3).map((t) => t.content.toLowerCase()).join(' ');
  
  if (lastMessages.includes('study') || lastMessages.includes('university') || lastMessages.includes('school')) return 'Education';
  if (lastMessages.includes('work') || lastMessages.includes('job') || lastMessages.includes('career')) return 'Career';
  if (lastMessages.includes('travel') || lastMessages.includes('country') || lastMessages.includes('city')) return 'Travel';
  if (lastMessages.includes('music') || lastMessages.includes('movie') || lastMessages.includes('game')) return 'Entertainment';
  if (lastMessages.includes('sport') || lastMessages.includes('gym') || lastMessages.includes('football')) return 'Sports';
  
  return 'General';
}
