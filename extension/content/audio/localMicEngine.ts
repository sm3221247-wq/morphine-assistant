import { DeepgramClient } from '../../offscreen/deepgramClient';
import { VADProcessor } from '../../offscreen/vad';
import { EVENTS, createMessage } from '../../shared/events';
import { DEEPGRAM_SAMPLE_RATE } from '../../shared/constants';
import { useWingmanStore } from '../state/store';

function safeSendMessage(msg: any): void {
  try {
    if (typeof chrome !== 'undefined' && chrome.runtime?.id) {
      chrome.runtime.sendMessage(msg).catch(() => {});
    }
  } catch {}
}

export class LocalMicEngine {
  private stream: MediaStream | null = null;
  private deepgramClient: DeepgramClient | null = null;
  private vadProcessor: VADProcessor | null = null;
  private isActive: boolean = false;
  private isStarting: boolean = false;
  private isPaused: boolean = false;

  async start(deepgramToken: string): Promise<void> {
    if (this.isActive || this.isStarting) return;

    const token = deepgramToken.trim();
    if (!token || token.length < 5) {
      throw new Error('Deepgram API Key is missing. Please enter your Deepgram API Key in settings.');
    }

    this.isStarting = true;

    try {
      console.log('[Wingman Content] Requesting local microphone access...');

      // Capture microphone using standard browser constraints
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (err1) {
        console.warn('[Wingman Content] First mic capture attempt notice, trying basic audio:', err1);
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      const store = useWingmanStore.getState();
      store.updateStatus({ mic: 'active' });
      safeSendMessage(createMessage(EVENTS.STATUS_UPDATE, { mic: 'active' }));

      this.deepgramClient = new DeepgramClient(token, 'local');
      await this.deepgramClient.connect();

      this.isActive = true;
      this.isPaused = false;
      store.updateStatus({ deepgramLocal: 'connected', assistant: 'ready' });
      safeSendMessage(createMessage(EVENTS.STATUS_UPDATE, { deepgramLocal: 'connected', assistant: 'ready' }));

      this.vadProcessor = new VADProcessor(
        this.stream,
        DEEPGRAM_SAMPLE_RATE,
        (audioData) => {
          if (!this.isPaused) {
            this.deepgramClient?.sendAudio(audioData);
          }
        },
      );
      // VADProcessor auto-starts via initWorklet() in its constructor — no .start() needed
      console.log('[Wingman Content] Local microphone listener active');
    } catch (err: any) {
      console.warn('[Wingman Content] Local mic notice:', err?.message || err);
      const store = useWingmanStore.getState();
      // Do not block assistant: let tab audio listen to other room members
      store.updateStatus({ mic: 'inactive', assistant: 'ready', message: 'Listening to tab audio (Mic in use by Free4Talk)' });
      safeSendMessage(createMessage(EVENTS.STATUS_UPDATE, { mic: 'inactive', assistant: 'ready' }));
    } finally {
      this.isStarting = false;
    }
  }

  setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (this.stream) {
      this.stream.getAudioTracks().forEach((track) => {
        track.enabled = !paused;
      });
    }
  }

  stop(): void {
    this.vadProcessor?.stop();
    this.vadProcessor = null;

    this.deepgramClient?.disconnect();
    this.deepgramClient = null;

    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }

    this.isActive = false;
    this.isStarting = false;
    this.isPaused = false;

    const store = useWingmanStore.getState();
    store.updateStatus({ mic: 'inactive', deepgramLocal: 'disconnected' });
    safeSendMessage(
      createMessage(EVENTS.STATUS_UPDATE, {
        mic: 'inactive',
        deepgramLocal: 'disconnected',
      }),
    );
  }
}

export const localMicEngine = new LocalMicEngine();
