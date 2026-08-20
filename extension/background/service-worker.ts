import { ConversationEngine } from './conversationEngine';
import { AIClient } from './aiClient';
import { StateManager } from './stateManager';
import { MessageRouter } from './messageRouter';
import { OFFSCREEN_URL } from '../shared/constants';
import { EVENTS, createMessage } from '../shared/events';

console.log('[Wingman] Service worker started');

// Dependency injection order: engine → aiClient → state → router
const engine = new ConversationEngine();
const aiClient = new AIClient(engine);
const state = new StateManager(engine, aiClient);
const router = new MessageRouter(state);

// ─── Offscreen Document ────────────────────────────────────────────
async function ensureOffscreen(): Promise<void> {
  try {
    const existing = await chrome.runtime.getContexts({
      contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    });
    if (existing.length > 0) return;

    await chrome.offscreen.createDocument({
      url: OFFSCREEN_URL,
      reasons: [chrome.offscreen.Reason.USER_MEDIA, chrome.offscreen.Reason.AUDIO_PLAYBACK],
      justification: 'Capture microphone and tab audio for speech recognition',
    });
    console.log('[Wingman] Offscreen document created');
  } catch (e) {
    console.warn('[Wingman] Offscreen document notice:', e);
  }
}

async function closeOffscreen(): Promise<void> {
  try {
    await chrome.offscreen.closeDocument();
  } catch {
    /* not open */
  }
}

// Helper to get keys from storage
async function getStoredKeys(): Promise<{ groqApiKey: string; deepgramApiKey: string }> {
  return new Promise((resolve) => {
    try {
      chrome.storage.local.get(['groqApiKey', 'geminiApiKey', 'deepgramApiKey', 'apiKeys'], (res) => {
        const groq = (res?.groqApiKey || res?.geminiApiKey || res?.apiKeys?.groqApiKey || '').trim();
        const dg = (res?.deepgramApiKey || res?.apiKeys?.deepgramApiKey || '').trim();
        resolve({ groqApiKey: groq, deepgramApiKey: dg });
      });
    } catch {
      resolve({ groqApiKey: '', deepgramApiKey: '' });
    }
  });
}

// ─── Start Assistant ───────────────────────────────────────────────
router.on(EVENTS.START_ASSISTANT, async (payload: any) => {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab?.id) {
    state.updateStatus({ assistant: 'error', message: 'No active tab found' });
    return;
  }

  state.setActiveTab(tab.id);

  // 1. Get API keys from payload or storage
  const stored = await getStoredKeys();
  const deepgramApiKey = (payload?.deepgramApiKey || stored.deepgramApiKey || '').trim();
  const groqApiKey = (payload?.groqApiKey || stored.groqApiKey || '').trim();

  // Cache key into AI client
  aiClient.setGroqApiKey(groqApiKey);

  // 2. Ensure offscreen document is up
  await ensureOffscreen();

  // 3. Tell offscreen audio engine to start tab audio with the key
  chrome.runtime.sendMessage(
    createMessage(EVENTS.START_ASSISTANT, { deepgramApiKey, groqApiKey }),
  ).catch(() => {});

  // 4. Get tab capture stream ID for remote room audio
  try {
    chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id }, (streamId) => {
      if (chrome.runtime.lastError || !streamId) {
        console.warn('[Wingman] Tab capture notice:', chrome.runtime.lastError?.message);
        return;
      }
      console.log('[Wingman] Tab capture stream ID obtained:', streamId);
      chrome.runtime.sendMessage(
        createMessage(EVENTS.TAB_CAPTURE_STREAM_ID, { streamId, deepgramApiKey }),
      ).catch(() => {});
    });
  } catch (err) {
    console.warn('[Wingman] Tab capture error:', err);
  }
});

// ─── Stop Assistant ────────────────────────────────────────────────
router.on(EVENTS.STOP_ASSISTANT, async () => {
  chrome.runtime.sendMessage(createMessage(EVENTS.STOP_ASSISTANT)).catch(() => {});
  await closeOffscreen();
  state.updateStatus({ assistant: 'idle', message: 'Stopped' });
  console.log('[Wingman] Assistant stopped');
});

// ─── Audio engine ready ────────────────────────────────────────────
router.on(EVENTS.AUDIO_ENGINE_READY, () => {
  state.updateStatus({ assistant: 'ready', message: 'Listening... Speak or let others speak.' });
  console.log('[Wingman] Audio engine ready and listening');
});

// ─── Audio engine error ────────────────────────────────────────────
router.on(EVENTS.AUDIO_ENGINE_ERROR, (payload) => {
  const p = payload as { message?: string };
  state.updateStatus({
    assistant: 'error',
    message: p?.message ?? 'Audio engine error. Please check mic permissions and API keys.',
  });
});
