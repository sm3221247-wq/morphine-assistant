export type AssistantStatus =
  | 'idle'
  | 'initializing'
  | 'ready'
  | 'listening'
  | 'understanding'
  | 'thinking'
  | 'error';

export type AudioStatus = 'inactive' | 'active' | 'error';

export interface StatusUpdate {
  assistant: AssistantStatus;
  mic: AudioStatus;
  tabAudio: AudioStatus;
  deepgramLocal: 'disconnected' | 'connected' | 'error';
  deepgramRemote: 'disconnected' | 'connected' | 'error';
  message?: string;
}

export interface InitializationStep {
  id: string;
  label: string;
  status: 'pending' | 'in-progress' | 'done' | 'error';
  error?: string;
}
