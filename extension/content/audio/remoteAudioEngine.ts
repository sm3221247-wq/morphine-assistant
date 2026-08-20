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

export class RemoteAudioEngine {
  private deepgramClient: DeepgramClient | null = null;
  private vadProcessor: VADProcessor | null = null;
  private audioContext: AudioContext | null = null;
  private destination: MediaStreamAudioDestinationNode | null = null;
  private connectedStreams = new Set<MediaStream>();
  private connectedElements = new Set<HTMLMediaElement>();
  private observer: MutationObserver | null = null;
  private scanInterval: ReturnType<typeof setInterval> | null = null;
  private isActive: boolean = false;
  private isStarting: boolean = false;
  private isHookInstalled: boolean = false;
  private isPaused: boolean = false;

  constructor() {
    this.installMediaHooks();
  }

  private installMediaHooks() {
    if (this.isHookInstalled || typeof window === 'undefined') return;
    this.isHookInstalled = true;

    const self = this;
    const origPlay = HTMLMediaElement.prototype.play;

    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      try {
        if (self.isActive && this.srcObject instanceof MediaStream) {
          self.connectMediaStream(this.srcObject);
        }
      } catch {}
      return origPlay.apply(this, arguments as any);
    };
  }

  async start(deepgramToken: string): Promise<void> {
    if (this.isActive || this.isStarting) return;

    const token = deepgramToken.trim();
    if (!token || token.length < 5) return;

    this.isStarting = true;

    try {
      console.log('[Wingman Content] Starting remote participant audio listener...');

      this.audioContext = new AudioContext({ sampleRate: DEEPGRAM_SAMPLE_RATE });
      this.destination = this.audioContext.createMediaStreamDestination();

      this.deepgramClient = new DeepgramClient(token, 'remote');
      await this.deepgramClient.connect();

      this.isActive = true;
      this.isPaused = false;
      const store = useWingmanStore.getState();
      store.updateStatus({ tabAudio: 'active', deepgramRemote: 'connected' });
      safeSendMessage(createMessage(EVENTS.STATUS_UPDATE, { tabAudio: 'active', deepgramRemote: 'connected' }));

      this.scanForExistingAudio();
      this.startDomObserver();

      this.vadProcessor = new VADProcessor(
        this.destination.stream,
        DEEPGRAM_SAMPLE_RATE,
        (audioData) => {
          if (!this.isPaused) {
            this.deepgramClient?.sendAudio(audioData);
          }
        },
      );
      // VADProcessor auto-starts via initWorklet() in its constructor — no .start() needed

      console.log('[Wingman Content] Remote audio listener active');
    } catch (err: any) {
      console.warn('[Wingman Content] Remote audio setup notice:', err?.message);
      const store = useWingmanStore.getState();
      store.updateStatus({ tabAudio: 'error' });
    } finally {
      this.isStarting = false;
    }
  }

  setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  private connectMediaStream(stream: MediaStream): void {
    if (!this.audioContext || !this.destination) return;
    if (this.connectedStreams.has(stream)) return;

    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return;

    try {
      const source = this.audioContext.createMediaStreamSource(stream);
      source.connect(this.destination);
      this.connectedStreams.add(stream);
      console.log('[Wingman Content] Connected remote participant MediaStream audio track');
    } catch (err) {
      console.warn('[Wingman Content] Failed to connect remote audio stream:', err);
    }
  }

  private scanForExistingAudio(): void {
    if (!this.audioContext) return;

    const mediaElements = document.querySelectorAll<HTMLMediaElement>('audio, video');
    mediaElements.forEach((el) => {
      if (el.srcObject instanceof MediaStream) {
        this.connectMediaStream(el.srcObject);
      }
    });

    if (this.scanInterval) clearInterval(this.scanInterval);
    this.scanInterval = setInterval(() => {
      if (!this.isActive) return;
      const currentEls = document.querySelectorAll<HTMLMediaElement>('audio, video');
      currentEls.forEach((el) => {
        if (el.srcObject instanceof MediaStream) {
          this.connectMediaStream(el.srcObject);
        }
      });
    }, 3000);
  }

  private startDomObserver(): void {
    if (this.observer || typeof document === 'undefined') return;

    this.observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const el = node as HTMLElement;
            if (el instanceof HTMLMediaElement && el.srcObject instanceof MediaStream) {
              this.connectMediaStream(el.srcObject);
            }
            el.querySelectorAll<HTMLMediaElement>('audio, video').forEach((m) => {
              if (m.srcObject instanceof MediaStream) {
                this.connectMediaStream(m.srcObject);
              }
            });
          }
        });
      });
    });

    this.observer.observe(document.body, { childList: true, subtree: true });
  }

  stop(): void {
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }

    this.observer?.disconnect();
    this.observer = null;

    this.vadProcessor?.stop();
    this.vadProcessor = null;

    this.deepgramClient?.disconnect();
    this.deepgramClient = null;

    this.connectedStreams.clear();
    this.connectedElements.clear();

    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
    this.destination = null;

    this.isActive = false;
    this.isStarting = false;
    this.isPaused = false;

    const store = useWingmanStore.getState();
    store.updateStatus({ tabAudio: 'inactive', deepgramRemote: 'disconnected' });
    safeSendMessage(
      createMessage(EVENTS.STATUS_UPDATE, {
        tabAudio: 'inactive',
        deepgramRemote: 'disconnected',
      }),
    );
  }
}

export const remoteAudioEngine = new RemoteAudioEngine();
