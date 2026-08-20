import type { AISuggestion } from '../../shared/types/aiResponse';

export function isValidAISuggestion(data: unknown): data is AISuggestion {
  if (typeof data !== 'object' || data === null) return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.requestId === 'string' &&
    typeof obj.reply === 'string' &&
    typeof obj.followUp === 'string' &&
    typeof obj.smartPhrase === 'string' &&
    typeof obj.topic === 'string' &&
    typeof obj.confidence === 'number'
  );
}
