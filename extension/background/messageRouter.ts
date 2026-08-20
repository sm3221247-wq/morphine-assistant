import type { EventName, WingmanMessage } from '../shared/events';
import { EVENTS } from '../shared/events';
import type { StateManager } from './stateManager';
import type { Transcript } from '../../shared/types/transcript';
import type { Speaker } from '../../shared/types/conversation';

export class MessageRouter {
  private handlers = new Map<EventName, Set<(payload: unknown) => void>>();
  private state: StateManager;

  constructor(state: StateManager) {
    this.state = state;
    this.setupListeners();
  }

  on(event: EventName, handler: (payload: unknown) => void): void {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event)!.add(handler);
  }

  private setupListeners(): void {
    chrome.runtime.onMessage.addListener((msg: WingmanMessage, _sender, sendResponse) => {
      this.routeMessage(msg);
      sendResponse({ received: true });
      return false;
    });
  }

  private routeMessage(msg: WingmanMessage): void {
    switch (msg.event) {
      case EVENTS.START_ASSISTANT:
        this.state.updateStatus({ assistant: 'initializing', message: 'Initializing...' });
        break;

      case EVENTS.STOP_ASSISTANT:
        this.state.cancelAI();
        this.state.reset();
        this.state.updateStatus({ assistant: 'idle', message: 'Stopped', mic: 'inactive', tabAudio: 'inactive' });
        break;

      case EVENTS.STATUS_UPDATE:
        this.state.updateStatus(msg.payload as Parameters<StateManager['updateStatus']>[0]);
        break;

      case EVENTS.MIC_STATUS_CHANGED: {
        const p = msg.payload as { status: 'active' | 'inactive' | 'error' };
        this.state.updateStatus({ mic: p.status });
        break;
      }

      case EVENTS.TAB_AUDIO_STATUS_CHANGED: {
        const p = msg.payload as { status: 'active' | 'inactive' | 'error' };
        this.state.updateStatus({ tabAudio: p.status });
        break;
      }

      case EVENTS.DEEPGRAM_CONNECTED: {
        const p = msg.payload as { source?: string };
        if (p?.source === 'remote') {
          this.state.updateStatus({ deepgramRemote: 'connected' });
        } else {
          this.state.updateStatus({ deepgramLocal: 'connected' });
        }
        break;
      }

      case EVENTS.DEEPGRAM_DISCONNECTED: {
        const p = msg.payload as { source?: string };
        if (p?.source === 'remote') {
          this.state.updateStatus({ deepgramRemote: 'disconnected' });
        } else {
          this.state.updateStatus({ deepgramLocal: 'disconnected' });
        }
        break;
      }

      case EVENTS.DEEPGRAM_ERROR: {
        const p = msg.payload as { source?: string; message?: string };
        this.state.updateStatus({
          message: `Speech recognition error: ${p?.message ?? 'unknown'}`,
        });
        break;
      }

      case EVENTS.TRANSCRIPT_FINAL:
      case EVENTS.TRANSCRIPT_PARTIAL:
        this.state.addTranscript(msg.payload as Transcript);
        break;

      case EVENTS.SPEAKER_CHANGED:
        this.state.setCurrentSpeaker(msg.payload as Speaker | null);
        break;

      case EVENTS.AI_REQUEST_STARTED:
        // Manual regenerate from UI
        this.state.triggerAI(true);
        break;

      default:
        break;
    }

    // Trigger custom handlers
    this.handlers.get(msg.event)?.forEach((h) => h(msg.payload));
  }
}
