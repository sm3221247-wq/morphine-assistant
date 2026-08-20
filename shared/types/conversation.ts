import type { Transcript } from './transcript';

export interface Speaker {
  id: string;
  name: string;
  isLocal: boolean;
}

export type TranscriptRole = 'user' | 'other';

export interface ConversationTurn {
  id: string;
  role: TranscriptRole;
  content: string;
  timestamp: number;
  speakerName?: string;
}

export interface ConversationContext {
  roomId?: string;
  participants: Speaker[];
  turns: ConversationTurn[];
  currentSpeaker?: Speaker;
  currentTopic?: string;
  latestMessage: string;
}

export interface UserPreferences {
  language: string;
  style: ConversationStyle;
  replyLength: ReplyLength;
  suggestionCount: number;
  autoHide: boolean;
  widgetPosition: WidgetPosition;
  theme: Theme;
  englishCoachMode: boolean;
}

export type ConversationStyle = 'Friendly' | 'Casual' | 'Confident' | 'Funny' | 'Professional' | 'English Learner';
export type ReplyLength = 'Short' | 'Medium' | 'Long';
export type Theme = 'Dark Glass' | 'Light';

export interface WidgetPosition {
  x: number;
  y: number;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  language: 'English',
  style: 'Friendly',
  replyLength: 'Short',
  suggestionCount: 3,
  autoHide: false,
  widgetPosition: { x: 20, y: 20 },
  theme: 'Dark Glass',
  englishCoachMode: false,
};
