export type TranscriptSource = 'local' | 'remote';

export interface Transcript {
  id: string;
  speakerId?: string;
  speakerName?: string;
  source: TranscriptSource;
  text: string;
  timestamp: number;
  confidence?: number;
  isFinal: boolean;
}

export interface TranscriptUpdate {
  transcript: Transcript;
  conversationId: string;
}
