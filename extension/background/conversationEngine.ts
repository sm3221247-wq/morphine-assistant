import type { Transcript } from '../../shared/types/transcript';
import type { ConversationTurn } from '../../shared/types/conversation';
import { CONTEXT_WINDOW_SIZE } from '../shared/constants';

type EngineEvent = 'turn_committed' | 'transcript_added';
type EngineListener = (turn: ConversationTurn) => void;

export class ConversationEngine {
  private turns: ConversationTurn[] = [];
  private lastSeenText: Record<string, string> = {};
  private listeners = new Map<EngineEvent, Set<EngineListener>>();
  private turnCounter = 0;

  /** Returns true if AI should be triggered */
  addTranscript(t: Transcript): boolean {
    if (!t.isFinal) return false;

    const text = t.text.trim();
    if (!text || text.length < 2) return false;

    // Dedup: skip if identical to last seen from same source
    if (this.lastSeenText[t.source] === text) return false;
    this.lastSeenText[t.source] = text;

    if (t.source === 'local') {
      this.commitTurn({
        id: `local-${++this.turnCounter}`,
        role: 'user',
        content: text,
        timestamp: t.timestamp,
      });
      // Always trigger AI on user speech so wingman gives follow-ups, advice & English coaching!
      return true;
    } else {
      this.commitTurn({
        id: `remote-${++this.turnCounter}`,
        role: 'other',
        content: text,
        timestamp: t.timestamp,
        speakerName: t.speakerName,
      });
      // Always trigger AI on other person's speech to suggest replies
      return true;
    }
  }

  private commitTurn(turn: ConversationTurn): void {
    this.turns.push(turn);
    if (this.turns.length > CONTEXT_WINDOW_SIZE * 2) {
      this.turns = this.turns.slice(-CONTEXT_WINDOW_SIZE);
    }
    this.emit('turn_committed', turn);
  }

  getContext(): ConversationTurn[] {
    return this.turns.slice(-CONTEXT_WINDOW_SIZE);
  }

  getLatestRemoteMessage(): string {
    const lastTurn = this.turns[this.turns.length - 1];
    return lastTurn?.content ?? '';
  }

  getCurrentTopic(): string {
    const text = this.turns
      .slice(-3)
      .map((t) => t.content.toLowerCase())
      .join(' ');
    if (/stud|universit|school|degree|major/.test(text)) return 'Education';
    if (/work|job|career|company|salary/.test(text)) return 'Career';
    if (/travel|countr|cit|visit|trip/.test(text)) return 'Travel';
    if (/music|movie|film|game|sport/.test(text)) return 'Entertainment';
    if (/food|eat|cook|restaurant/.test(text)) return 'Food';
    if (/famil|parent|sibling|friend/.test(text)) return 'Relationships';
    return 'General';
  }

  hasMeaningfulContext(): boolean {
    return this.turns.length > 0;
  }

  reset(): void {
    this.turns = [];
    this.lastSeenText = {};
    this.turnCounter = 0;
    this.listeners.clear();
  }

  on(event: EngineEvent, listener: EngineListener): void {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(listener);
  }

  off(event: EngineEvent, listener: EngineListener): void {
    this.listeners.get(event)?.delete(listener);
  }

  private emit(event: EngineEvent, turn: ConversationTurn): void {
    this.listeners.get(event)?.forEach((l) => l(turn));
  }
}
