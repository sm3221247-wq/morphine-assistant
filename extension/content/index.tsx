import './ui/styles.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { WingmanWidget } from './ui/WingmanWidget';
import { useWingmanStore } from './state/store';
import { EVENTS, createMessage } from '../shared/events';
import { free4TalkAdapter } from './free4talk/adapter';
import { SpeakerDetector } from './free4talk/speakerDetector';
import { safeSendMessage } from './utils/chromeSafe';
import type { WingmanMessage } from '../shared/events';
import type { AISuggestion } from '../../shared/types/aiResponse';
import type { StatusUpdate } from '../shared/types';
import type { Transcript } from '../../shared/types/transcript';

console.log('[Wingman] Free4Talk Content Script active on:', window.location.href);

let reactRoot: ReturnType<typeof createRoot> | null = null;

// Initialize continuous Speaker Detector
const speakerDetector = new SpeakerDetector(free4TalkAdapter);
speakerDetector.start();
speakerDetector.on((event, speaker) => {
  if (event === 'SPEAKER_CHANGED' && speaker) {
    const store = useWingmanStore.getState();
    const displayName = speaker.isLocal ? `${store.userName || 'You'} (You)` : speaker.name;
    store.setCurrentSpeaker(displayName);
    safeSendMessage(
      createMessage(EVENTS.SPEAKER_CHANGED, {
        id: speaker.id,
        name: displayName,
        isLocal: speaker.isLocal,
      }),
    );
  }
});

function mountWidget(): void {
  try {
    let container = document.getElementById('wingman-root');
    if (!container) {
      if (!document.body) return;
      container = document.createElement('div');
      container.id = 'wingman-root';
      container.style.cssText = 'position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483647; pointer-events: none;';
      document.body.appendChild(container);
    }

    if (!reactRoot) {
      reactRoot = createRoot(container);
      reactRoot.render(<WingmanWidgetWithVisibility />);
      console.log('[Wingman] Floating Widget mounted successfully!');
    }
  } catch (err) {
    console.error('[Wingman] Error mounting widget:', err);
  }
}

function WingmanWidgetWithVisibility() {
  const isVisible = useWingmanStore((s) => s.isVisible);
  if (!isVisible) return null;
  return <WingmanWidget />;
}

// ─── Listen for Background Messages ──────────────────────────────────────────
// ─── Listen for Background & Popup Messages ──────────────────────────────────
chrome.runtime?.onMessage?.addListener((msg: any, sender: any, sendResponse: any) => {
  const store = useWingmanStore.getState();

  // Force show when requested by popup or START_ASSISTANT
  if (
    msg?.type === 'SHOW_WINGMAN_WIDGET' ||
    msg?.event === 'WINGMAN_FORCE_SHOW' ||
    msg?.type === 'WINGMAN_FORCE_SHOW' ||
    msg?.event === EVENTS.START_ASSISTANT ||
    (msg?.event as string) === 'SHOW_WINGMAN_WIDGET'
  ) {
    store.setVisible(true);
    store.setMinimized(false);
    mountWidget();
    
    // Ensure widget is within visible viewport bounds
    const widgetEl = document.querySelector('.wingman-widget') as HTMLElement;
    if (widgetEl) {
      widgetEl.style.display = 'flex';
      widgetEl.style.opacity = '1';
      widgetEl.style.visibility = 'visible';
    }

    sendResponse?.({ success: true, status: 'visible' });
    return true;
  }

  switch (msg?.event || msg?.type) {
    case EVENTS.STATUS_UPDATE: {
      store.updateStatus(msg.payload as Partial<StatusUpdate>);
      break;
    }

    case EVENTS.AI_RESPONSE_RECEIVED: {
      const suggestion = msg.payload as AISuggestion;
      store.setSuggestion(suggestion);
      store.setAiProcessing(false);
      break;
    }

    case EVENTS.AI_REQUEST_STARTED: {
      store.setAiProcessing(true);
      break;
    }

    case EVENTS.AI_ERROR: {
      const p = msg.payload as { message: string };
      store.setAiProcessing(false);
      store.updateStatus({ message: p.message });
      break;
    }

    case EVENTS.TRANSCRIPT_FINAL: {
      const t = msg.payload as Transcript;
      const activeSpeaker = free4TalkAdapter.getActiveSpeaker();
      let speakerName: string;

      if (t.source === 'local') {
        speakerName = `${store.userName || 'You'} (You)`;
        store.setLocalTranscript(t.text);
      } else {
        speakerName = (activeSpeaker?.name && !activeSpeaker.isLocal) ? activeSpeaker.name : (store.currentSpeakerName || 'Zara');
        store.setRemoteTranscript(t.text);
      }

      store.setCurrentSpeaker(speakerName);
      store.addSpeakerTurn({
        speaker: speakerName,
        text: t.text,
        isLocal: t.source === 'local',
        timestamp: t.timestamp || Date.now(),
      });

      safeSendMessage(
        createMessage(EVENTS.SPEAKER_CHANGED, {
          name: speakerName,
          isLocal: t.source === 'local',
        }),
      );
      break;
    }

    case EVENTS.SPEAKER_CHANGED: {
      const s = msg.payload as { name?: string };
      if (s?.name) store.setCurrentSpeaker(s.name);
      break;
    }

    default:
      break;
  }
  return true;
});

// Auto-mount on load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountWidget);
} else {
  mountWidget();
}

// Ensure widget persists across Free4Talk SPA route changes
const mountInterval = setInterval(() => {
  if (!document.getElementById('wingman-root') && document.body) {
    reactRoot = null;
    mountWidget();
  }
}, 1000);

window.addEventListener('beforeunload', () => {
  clearInterval(mountInterval);
  speakerDetector.stop();
});
