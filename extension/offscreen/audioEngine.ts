import { DeepgramClient } from './deepgramClient';
import { VADProcessor } from './vad';
import { EVENTS, createMessage } from '../shared/events';
import type { WingmanMessage } from '../shared/events';
import { BACKEND_URL, DEEPGRAM_SAMPLE_RATE } from '../shared/constants';

class OffscreenAudioEngine {
  private tabStream: MediaStream | null = null;
  private deepgramRemote: DeepgramClient | null = null;
  private remoteVad: VADProcessor | null = null;
  private cachedDeepgramKey: string = '';

  constructor() {
    this.setupMessageListener();
    console.log('[Wingman Offscreen] Tab audio engine initialized');
  }

  private setupMessageListener() {
    chrome.runtime.onMessage.addListener((msg: WingmanMessage) => {
      switch (msg.event) {
        case EVENTS.STOP_ASSISTANT:
          this.stop();
          break;
        case EVENTS.TAB_CAPTURE_STREAM_ID: {
          const payload = msg.payload as any;
          const streamId = typeof payload === 'string' ? payload : payload?.streamId;
          const key = payload?.deepgramApiKey;
          if (streamId) {
            this.startTabAudio(streamId, key);
          }
          break;
        }
      }
    });
  }

  private async fetchDeepgramToken(explicitKey?: string): Promise<string> {
    if (explicitKey && typeof explicitKey === 'string' && explicitKey.trim().length > 5) {
      this.cachedDeepgramKey = explicitKey.trim();
      return this.cachedDeepgramKey;
    }

    if (this.cachedDeepgramKey && this.cachedDeepgramKey.length > 5) {
      return this.cachedDeepgramKey;
    }

    const directKey = await new Promise<string>((resolve) => {
      try {
        chrome.storage.local.get(['deepgramApiKey', 'apiKeys'], (res) => {
          const key = (res?.deepgramApiKey || res?.apiKeys?.deepgramApiKey || '').trim();
          resolve(key);
        });
      } catch {
        resolve('');
      }
    });

    if (directKey && directKey.length > 5) {
      this.cachedDeepgramKey = directKey;
      return directKey;
    }

    try {
      const res = await fetch(`${BACKEND_URL}/api/deepgram/token`, { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        const data = await res.json();
        if (data.key && typeof data.key === 'string' && data.key.trim().length > 5) {
          this.cachedDeepgramKey = data.key.trim();
          return this.cachedDeepgramKey;
        }
      }
    } catch {
      // Server not reachable
    }

    throw new Error('Deepgram API Key not found');
  }

  private async startTabAudio(streamId: string, explicitKey?: string) {
    if (!streamId) return;

    try {
      console.log('[Wingman Offscreen] Capturing tab audio stream:', streamId);

      this.tabStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          mandatory: {
            chromeMediaSource: 'tab',
            chromeMediaSourceId: streamId,
          },
        } as unknown as MediaTrackConstraints,
      });

      // Forward audio to speakers so user can hear others
      const audioContext = new AudioContext();
      const source = audioContext.createMediaStreamSource(this.tabStream);
      source.connect(audioContext.destination);

      chrome.runtime.sendMessage(
        createMessage(EVENTS.STATUS_UPDATE, { tabAudio: 'active' }),
      ).catch(() => {});

      const token = await this.fetchDeepgramToken(explicitKey);
      this.deepgramRemote = new DeepgramClient(token, 'remote');
      await this.deepgramRemote.connect();

      chrome.runtime.sendMessage(
        createMessage(EVENTS.STATUS_UPDATE, { deepgramRemote: 'connected' }),
      ).catch(() => {});

      this.remoteVad = new VADProcessor(
        this.tabStream,
        DEEPGRAM_SAMPLE_RATE,
        (audioData) => {
          this.deepgramRemote?.sendAudio(audioData);
        },
      );

      console.log('[Wingman Offscreen] Remote tab audio & Deepgram pipeline active!');
    } catch (err) {
      console.error('[Wingman Offscreen] Error starting tab audio:', err);
      chrome.runtime.sendMessage(
        createMessage(EVENTS.STATUS_UPDATE, { tabAudio: 'error', deepgramRemote: 'error' }),
      ).catch(() => {});
    }
  }

  private stop() {
    this.tabStream?.getTracks().forEach((r) => r.stop());
    this.remoteVad?.stop();
    this.deepgramRemote?.disconnect();

    this.tabStream = null;
    this.remoteVad = null;
    this.deepgramRemote = null;

    chrome.runtime.sendMessage(
      createMessage(EVENTS.STATUS_UPDATE, {
        tabAudio: 'inactive',
        deepgramRemote: 'disconnected',
      }),
    ).catch(() => {});
    console.log('[Wingman Offscreen] Tab audio engine stopped.');
  }
}

// Instantiate engine
new OffscreenAudioEngine();
