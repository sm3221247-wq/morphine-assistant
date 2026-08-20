import { Free4TalkAdapter } from './adapter';
import type { Speaker } from '../../../shared/types/conversation';

type SpeakerEvent = 'SPEAKER_CHANGED' | 'PARTICIPANT_JOINED' | 'PARTICIPANT_LEFT';

type SpeakerListener = (event: SpeakerEvent, data: Speaker | null) => void;

export class SpeakerDetector {
  private adapter: Free4TalkAdapter;
  private listeners: SpeakerListener[] = [];
  private lastSpeaker: Speaker | null = null;
  private lastParticipantIds: Set<string> = new Set();
  private stopObserver: (() => void) | null = null;
  private pollInterval: ReturnType<typeof setInterval> | null = null;

  constructor(adapter: Free4TalkAdapter) {
    this.adapter = adapter;
  }

  start(): void {
    // Primary: MutationObserver
    this.stopObserver = this.adapter.observeSpeakerChanges((speaker) => {
      this.handleSpeakerChange(speaker);
    });

    // Fallback: lightweight polling for participant changes
    this.pollInterval = setInterval(() => {
      this.checkParticipantChanges();
    }, 3000);

    console.log('[Wingman] SpeakerDetector started');
  }

  stop(): void {
    this.stopObserver?.();
    if (this.pollInterval) clearInterval(this.pollInterval);
    console.log('[Wingman] SpeakerDetector stopped');
  }

  on(listener: SpeakerListener): void {
    this.listeners.push(listener);
  }

  off(listener: SpeakerListener): void {
    this.listeners = this.listeners.filter((l) => l !== listener);
  }

  private emit(event: SpeakerEvent, data: Speaker | null): void {
    this.listeners.forEach((l) => l(event, data));
  }

  private handleSpeakerChange(speaker: Speaker | null): void {
    if (speaker?.id !== this.lastSpeaker?.id) {
      this.lastSpeaker = speaker;
      this.emit('SPEAKER_CHANGED', speaker);
      if (speaker) console.log('[Wingman] Speaker changed:', speaker.name);
    }
  }

  private checkParticipantChanges(): void {
    const current = this.adapter.getParticipants();
    const currentIds = new Set(current.map((p) => p.id));

    current.forEach((p) => {
      if (!this.lastParticipantIds.has(p.id)) {
        this.emit('PARTICIPANT_JOINED', p);
        console.log('[Wingman] Participant joined:', p.name);
      }
    });

    this.lastParticipantIds.forEach((id) => {
      if (!currentIds.has(id)) {
        this.emit('PARTICIPANT_LEFT', null);
        console.log('[Wingman] Participant left:', id);
      }
    });

    this.lastParticipantIds = currentIds;
  }
}
