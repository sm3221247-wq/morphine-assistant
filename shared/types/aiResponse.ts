export interface AISuggestion {
  requestId: string;
  reply: string;
  followUp: string;
  smartPhrase: string;
  topic: string;
  confidence: number;
  englishCorrection?: EnglishCorrection;
}

export interface EnglishCorrection {
  original: string;
  corrected: string;
  natural: string;
}

export interface AISuggestionRequest {
  conversation: Array<{ role: 'user' | 'assistant' | 'other'; content: string; speakerName?: string }>;
  currentSpeaker?: { id?: string; name: string; isLocal: boolean };
  userPreferences: {
    language: string;
    style: string;
    replyLength: string;
    englishCoachMode: boolean;
  };
  latestMessage: string;
}
