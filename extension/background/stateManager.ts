import { EVENTS, createMessage } from '../shared/events';
import type { StatusUpdate } from '../shared/types';
import type { Transcript } from '../../shared/types/transcript';
import type { Speaker } from '../../shared/types/conversation';
import type { ConversationEngine } from './conversationEngine';
import type { AIClient } from './aiClient';

export class StateManager {
  private status: StatusUpdate = {
    assistant: 'idle',
    mic: 'inactive',
    tabAudio: 'inactive',
    deepgramLocal: 'disconnected',
    deepgramRemote: 'disconnected',
    message: 'Ready',
  };
  private activeTabId: number | null = null;
  private engine: ConversationEngine;
  private aiClient: AIClient;

  constructor(engine: ConversationEngine, aiClient: AIClient) {
    this.engine = engine;
    this.aiClient = aiClient;
  }

  setActiveTab(tabId: number): void {
    this.activeTabId = tabId;
    this.aiClient.setActiveTab(tabId);
  }

  updateStatus(update: Partial<StatusUpdate>): void {
    this.status = { ...this.status, ...update };

    // Auto-resolve initializing → ready if tab audio or mic is active
    if (this.status.assistant === 'initializing') {
      const micOk = this.status.mic === 'active';
      const tabOk = this.status.tabAudio === 'active';
      const dgOk = this.status.deepgramLocal === 'connected' || this.status.deepgramRemote === 'connected';
      if ((micOk || tabOk) && dgOk) {
        this.status.assistant = 'ready';
        this.status.message = 'Listening... Speak or let others speak';
      }
    }

    this.broadcast(EVENTS.STATUS_UPDATE, this.status);
  }

  setCurrentSpeaker(speaker: Speaker | null): void {
    this.aiClient.setCurrentSpeaker(speaker);
    if (speaker) {
      this.broadcast(EVENTS.SPEAKER_CHANGED, { name: speaker.name });
    }
  }

  addTranscript(t: Transcript): void {
    const shouldTriggerAI = this.engine.addTranscript(t);
    // Always forward transcript to UI
    this.broadcast(t.isFinal ? EVENTS.TRANSCRIPT_FINAL : EVENTS.TRANSCRIPT_PARTIAL, t);
    if (shouldTriggerAI) {
      this.aiClient.triggerSuggestion();
    }
  }

  triggerAI(force = false): void {
    this.aiClient.triggerSuggestion(force);
  }

  cancelAI(): void {
    this.aiClient.cancelCurrent();
  }

  reset(): void {
    this.engine.reset();
    this.aiClient.cancelCurrent();
    this.activeTabId = null;
    this.status = {
      assistant: 'idle',
      mic: 'inactive',
      tabAudio: 'inactive',
      deepgramLocal: 'disconnected',
      deepgramRemote: 'disconnected',
      message: 'Stopped',
    };
  }

  private broadcast(event: typeof EVENTS[keyof typeof EVENTS], payload?: unknown): void {
    if (this.activeTabId) {
      chrome.tabs.sendMessage(this.activeTabId, createMessage(event, payload)).catch(() => {});
      return;
    }
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) {
        chrome.tabs.sendMessage(tabs[0].id, createMessage(event, payload)).catch(() => {});
      }
    });
  }
}
