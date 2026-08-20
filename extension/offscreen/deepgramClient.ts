import { EVENTS, createMessage } from '../shared/events';
import type { Transcript } from '../../shared/types/transcript';
import { DEEPGRAM_LANGUAGE, DEEPGRAM_MODEL, DEEPGRAM_SAMPLE_RATE } from '../shared/constants';

function safeSendMessage(msg: any): void {
  try {
    if (typeof chrome !== 'undefined' && chrome.runtime?.id) {
      chrome.runtime.sendMessage(msg).catch(() => {});
    }
  } catch {}
}

export class DeepgramClient {
  private socket: WebSocket | null = null;
  private token: string;
  private source: 'local' | 'remote';
  private keepAliveInterval: ReturnType<typeof setInterval> | null = null;

  constructor(token: string, source: 'local' | 'remote') {
    this.token = token;
    this.source = source;
  }

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const cleanToken = this.token ? this.token.trim() : '';
      if (!cleanToken) {
        reject(new Error(`Missing Deepgram token for ${this.source} stream`));
        return;
      }

      const qs = new URLSearchParams({
        model: DEEPGRAM_MODEL,
        language: DEEPGRAM_LANGUAGE,
        encoding: 'linear16',
        sample_rate: DEEPGRAM_SAMPLE_RATE.toString(),
        channels: '1',
        interim_results: 'true',
        smart_format: 'true',
        endpointing: '300',
      });

      const url = `wss://api.deepgram.com/v1/listen?${qs}`;
      console.log(`[Wingman Deepgram ${this.source}] Connecting to WebSocket...`);

      try {
        this.socket = new WebSocket(url, ['token', cleanToken]);
        this.socket.binaryType = 'arraybuffer';

        this.socket.onopen = () => {
          console.log(`[Wingman Deepgram ${this.source}] Connected successfully!`);
          this.startKeepAlive();
          safeSendMessage(createMessage(EVENTS.DEEPGRAM_CONNECTED, { source: this.source }));
          resolve();
        };

        this.socket.onmessage = this.handleMessage.bind(this);

        this.socket.onerror = (e) => {
          console.error(`[Wingman Deepgram ${this.source}] WebSocket error:`, e);
          safeSendMessage(
            createMessage(EVENTS.DEEPGRAM_ERROR, {
              source: this.source,
              message: 'Failed to authenticate or connect with Deepgram. Check your Deepgram API Key.',
            }),
          );
          reject(e);
        };

        this.socket.onclose = (e) => {
          console.log(`[Wingman Deepgram ${this.source}] WebSocket closed (code: ${e.code}, reason: ${e.reason})`);
          if (e.code === 4001 || e.code === 4002 || e.code === 4003) {
            safeSendMessage(
              createMessage(EVENTS.DEEPGRAM_ERROR, {
                source: this.source,
                message: 'Deepgram authentication failed. Please check your Deepgram API key credits/validity.',
              }),
            );
          }
          this.cleanup();
        };
      } catch (err) {
        console.error(`[Wingman Deepgram ${this.source}] Exception during connect:`, err);
        reject(err);
      }
    });
  }

  sendAudio(data: Int16Array): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(data.buffer);
    }
  }

  disconnect(): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      try {
        this.socket.send(JSON.stringify({ type: 'CloseStream' }));
      } catch {
        // Ignore
      }
    }
    this.cleanup();
  }

  private handleMessage(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data);

      if (data.type === 'Error' || data.error) {
        const errorMsg = data.description || data.message || data.error || 'Deepgram error';
        console.error(`[Wingman Deepgram ${this.source}] Deepgram returned error:`, errorMsg);
        safeSendMessage(
          createMessage(EVENTS.DEEPGRAM_ERROR, {
            source: this.source,
            message: errorMsg,
          }),
        );
        return;
      }

      if (data.type === 'Results') {
        const text = data.channel?.alternatives?.[0]?.transcript;
        if (!text || text.trim().length === 0) return;

        const isFinal = Boolean(data.is_final || data.speech_final);
        const eventName = isFinal ? EVENTS.TRANSCRIPT_FINAL : EVENTS.TRANSCRIPT_PARTIAL;

        const transcript: Transcript = {
          id: data.metadata?.request_id || `${Date.now()}`,
          text: text.trim(),
          isFinal,
          source: this.source,
          timestamp: Date.now(),
        };

        console.log(`[Wingman Deepgram ${this.source}] Transcript (${isFinal ? 'FINAL' : 'PARTIAL'}):`, text);
        safeSendMessage(createMessage(eventName, transcript));
      }
    } catch (e) {
      console.warn(`[Wingman Deepgram ${this.source}] Error parsing message:`, e);
    }
  }

  private startKeepAlive(): void {
    if (this.keepAliveInterval) clearInterval(this.keepAliveInterval);
    this.keepAliveInterval = setInterval(() => {
      if (this.socket?.readyState === WebSocket.OPEN) {
        this.socket.send(JSON.stringify({ type: 'KeepAlive' }));
      }
    }, 8000);
  }

  private cleanup(): void {
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }
    if (this.socket) {
      this.socket.onclose = null;
      this.socket.onerror = null;
      this.socket.onmessage = null;
      try {
        this.socket.close();
      } catch {}
      this.socket = null;
    }
    safeSendMessage(
      createMessage(EVENTS.DEEPGRAM_DISCONNECTED, { source: this.source })
    );
  }
}
