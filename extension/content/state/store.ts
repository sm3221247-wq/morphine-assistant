import { create } from 'zustand';
import type { AISuggestion } from '../../../shared/types/aiResponse';
import type { AssistantStatus, AudioStatus, InitializationStep, StatusUpdate } from '../../shared/types';
import { localMicEngine } from '../audio/localMicEngine';
import { remoteAudioEngine } from '../audio/remoteAudioEngine';
import { safeStorageGet, safeStorageSet } from '../utils/chromeSafe';

export interface SuggestionHistoryItem {
  id: string;
  suggestion: AISuggestion;
  speakerName: string;
  timestamp: number;
}

interface WingmanState {
  // Status
  assistantStatus: AssistantStatus;
  micStatus: AudioStatus;
  tabAudioStatus: AudioStatus;
  deepgramLocalStatus: 'disconnected' | 'connected' | 'error';
  deepgramRemoteStatus: 'disconnected' | 'connected' | 'error';
  statusMessage: string;
  isPaused: boolean;

  // Speaker & Context
  userName: string;
  localTranscript: string;
  remoteTranscript: string;
  currentSpeakerName: string;
  speakerTurns: Array<{ speaker: string; text: string; isLocal: boolean; timestamp: number }>;

  // AI & Suggestions
  suggestion: AISuggestion | null;
  isAiProcessing: boolean;
  isPinned: boolean;
  isHovered: boolean;
  suggestionHistory: SuggestionHistoryItem[];

  // UI
  isMinimized: boolean;
  isVisible: boolean;
  showHistory: boolean;
  opacity: number;
  width: number;
  initSteps: InitializationStep[];
  englishCoachMode: boolean;

  // Actions
  setUserName: (name: string) => void;
  togglePause: () => void;
  setPaused: (v: boolean) => void;
  togglePin: () => void;
  setHovered: (v: boolean) => void;
  setShowHistory: (v: boolean) => void;
  setOpacity: (v: number) => void;
  setWidth: (w: number) => void;
  updateStatus: (update: Partial<StatusUpdate>) => void;
  setSuggestion: (s: AISuggestion | null) => void;
  restoreSuggestion: (s: AISuggestion) => void;
  setLocalTranscript: (t: string) => void;
  setRemoteTranscript: (t: string) => void;
  setCurrentSpeaker: (name: string) => void;
  addSpeakerTurn: (turn: { speaker: string; text: string; isLocal: boolean; timestamp: number }) => void;
  setMinimized: (v: boolean) => void;
  setVisible: (v: boolean) => void;
  setAiProcessing: (v: boolean) => void;
  updateInitStep: (id: string, status: InitializationStep['status'], error?: string) => void;
  resetInitSteps: () => void;
  setEnglishCoachMode: (v: boolean) => void;
}

const DEFAULT_INIT_STEPS: InitializationStep[] = [
  { id: 'mic', label: 'Microphone', status: 'pending' },
  { id: 'tabAudio', label: 'Tab Audio', status: 'pending' },
  { id: 'deepgram', label: 'Speech Recognition', status: 'pending' },
  { id: 'ai', label: 'AI Ready', status: 'pending' },
];

export const useWingmanStore = create<WingmanState>((set, get) => ({
  assistantStatus: 'idle',
  micStatus: 'inactive',
  tabAudioStatus: 'inactive',
  deepgramLocalStatus: 'disconnected',
  deepgramRemoteStatus: 'disconnected',
  statusMessage: 'Ready',
  isPaused: false,

  userName: '',
  localTranscript: '',
  remoteTranscript: '',
  currentSpeakerName: '',
  speakerTurns: [],

  suggestion: null,
  isAiProcessing: false,
  isPinned: false,
  isHovered: false,
  suggestionHistory: [],

  isMinimized: false,
  isVisible: true,
  showHistory: false,
  opacity: 0.85,
  width: 320,
  initSteps: DEFAULT_INIT_STEPS,
  englishCoachMode: false,

  setUserName: (name) => set({ userName: name }),

  togglePause: () => {
    const nextPaused = !get().isPaused;
    localMicEngine.setPaused(nextPaused);
    remoteAudioEngine.setPaused(nextPaused);
    set({
      isPaused: nextPaused,
      statusMessage: nextPaused ? '⏸ Audio Listening Paused' : 'Listening... Speak or let others speak',
    });
  },

  setPaused: (v) => {
    localMicEngine.setPaused(v);
    remoteAudioEngine.setPaused(v);
    set({ isPaused: v });
  },

  togglePin: () => set((s) => ({ isPinned: !s.isPinned })),
  setHovered: (v) => set({ isHovered: v }),
  setShowHistory: (v) => set({ showHistory: v }),
  setOpacity: (v) => {
    set({ opacity: v });
    safeStorageSet({ widgetOpacity: v });
  },
  setWidth: (w) => {
    set({ width: w });
    safeStorageSet({ widgetWidth: w });
  },

  updateStatus: (update) =>
    set((state) => {
      const nextMic = update.mic ?? state.micStatus;
      const nextTab = update.tabAudio ?? state.tabAudioStatus;
      const nextDgLocal = update.deepgramLocal ?? state.deepgramLocalStatus;
      const nextAssistant = update.assistant ?? state.assistantStatus;

      const newSteps: InitializationStep[] = state.initSteps.map((step) => {
        if (step.id === 'mic') {
          return { ...step, status: (nextMic === 'active' ? 'done' : nextMic === 'error' ? 'error' : 'in-progress') as InitializationStep['status'] };
        }
        if (step.id === 'tabAudio') {
          return { ...step, status: (nextTab === 'active' ? 'done' : nextTab === 'error' ? 'error' : 'in-progress') as InitializationStep['status'] };
        }
        if (step.id === 'deepgram') {
          return { ...step, status: (nextDgLocal === 'connected' ? 'done' : nextDgLocal === 'error' ? 'error' : 'in-progress') as InitializationStep['status'] };
        }
        if (step.id === 'ai') {
          return { ...step, status: (nextDgLocal === 'connected' || nextAssistant === 'ready' ? 'done' : 'in-progress') as InitializationStep['status'] };
        }
        return step;
      });

      return {
        assistantStatus: nextAssistant,
        micStatus: nextMic,
        tabAudioStatus: nextTab,
        deepgramLocalStatus: nextDgLocal,
        deepgramRemoteStatus: update.deepgramRemote ?? state.deepgramRemoteStatus,
        statusMessage: update.message ?? state.statusMessage,
        initSteps: newSteps,
      };
    }),

  setSuggestion: (s) => {
    if (!s) return;
    const current = get();

    // Always add to history
    const historyItem: SuggestionHistoryItem = {
      id: s.requestId || `sug-${Date.now()}`,
      suggestion: s,
      speakerName: current.currentSpeakerName || (current.localTranscript ? `${current.userName} (You)` : 'Zara'),
      timestamp: Date.now(),
    };

    const newHistory = [historyItem, ...current.suggestionHistory.slice(0, 14)];

    // If currently pinned or hovered, preserve current screen content so user can finish reading!
    if (current.isPinned || current.isHovered) {
      set({ suggestionHistory: newHistory });
      return;
    }

    set({ suggestion: s, suggestionHistory: newHistory });
  },

  restoreSuggestion: (s) => set({ suggestion: s, showHistory: false }),

  setLocalTranscript: (t) => set({ localTranscript: t }),
  setRemoteTranscript: (t) => set({ remoteTranscript: t }),
  setCurrentSpeaker: (name) => set({ currentSpeakerName: name }),

  addSpeakerTurn: (turn) =>
    set((state) => ({
      speakerTurns: [...state.speakerTurns.slice(-10), turn],
    })),

  setMinimized: (v) => set({ isMinimized: v }),
  setVisible: (v) => set({ isVisible: v }),
  setAiProcessing: (v) => set({ isAiProcessing: v }),
  updateInitStep: (id, status, error) =>
    set((state) => ({
      initSteps: state.initSteps.map((s) =>
        s.id === id ? { ...s, status, error } : s,
      ),
    })),
  resetInitSteps: () => set({ initSteps: DEFAULT_INIT_STEPS.map((s) => ({ ...s })) }),
  setEnglishCoachMode: (v) => set({ englishCoachMode: v }),
}));

// Init preferences, opacity, and userName safely
safeStorageGet(['preferences', 'userName', 'widgetOpacity', 'widgetWidth'], (result) => {
  const prefs = result?.preferences || {};
  if (prefs.englishCoachMode !== undefined) {
    useWingmanStore.getState().setEnglishCoachMode(prefs.englishCoachMode);
  }
  if (result?.userName) {
    useWingmanStore.getState().setUserName(result.userName);
  }
  if (result?.widgetOpacity !== undefined) {
    useWingmanStore.getState().setOpacity(result.widgetOpacity);
  }
  if (result?.widgetWidth !== undefined) {
    useWingmanStore.getState().setWidth(result.widgetWidth);
  }
});
