

function hexToRgba(hex: string, alpha: number): string {
  let c = (hex || '#0d101c').replace('#', '');
  if (c.length === 3) c = c.split('').map((x) => x + x).join('');
  const num = parseInt(c, 16) || 0;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

const getGlassTextureSvg = (type: string, scale: number) => {
  const s = Math.max(0.2, scale || 1.0);
  switch (type) {
    case 'frosted':
      return `url("data:image/svg+xml,%3Csvg viewBox='0 0 240 240' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='fg'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='${(0.35 * s).toFixed(3)}' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='matrix' values='1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.5 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23fg)' opacity='1'/%3E%3C/svg%3E")`;
    case 'fine_frost':
      return `url("data:image/svg+xml,%3Csvg viewBox='0 0 240 240' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='ff'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='${(0.75 * s).toFixed(3)}' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='matrix' values='1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.45 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23ff)' opacity='1'/%3E%3C/svg%3E")`;
    case 'micro_grain':
      return `url("data:image/svg+xml,%3Csvg viewBox='0 0 240 240' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='mg'%3E%3CfeTurbulence type='turbulence' baseFrequency='${(1.2 * s).toFixed(3)}' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='matrix' values='1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.4 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23mg)' opacity='1'/%3E%3C/svg%3E")`;
    case 'soft_glass':
      return `url("data:image/svg+xml,%3Csvg viewBox='0 0 240 240' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='sg'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='${(0.12 * s).toFixed(3)}' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='matrix' values='1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.35 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23sg)' opacity='1'/%3E%3C/svg%3E")`;
    case 'etched':
      return `url("data:image/svg+xml,%3Csvg viewBox='0 0 240 240' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='eg'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='${(0.08 * s).toFixed(3)}' numOctaves='4' stitchTiles='stitch'/%3E%3CfeDiffuseLighting in='noise' lighting-color='%23ffffff' surfaceScale='1.2'%3E%3CfeDistantLight azimuth='45' elevation='55'/%3E%3C/feDiffuseLighting%3E%3CfeColorMatrix type='matrix' values='1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.5 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23eg)' opacity='1'/%3E%3C/svg%3E")`;
    case 'clear':
    default:
      return 'none';
  }
};

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useWingmanStore } from '../state/store';
import { localMicEngine } from '../audio/localMicEngine';
import { remoteAudioEngine } from '../audio/remoteAudioEngine';
import { roomAutomation, FREE4TALK_EMOJI_LIST } from '../automation/roomAutomation';
import { BulkManagementPanel } from './room-management/BulkManagementPanel';
import { EVENTS, createMessage } from '../../shared/events';
import { safeStorageGet, safeStorageSet, safeSendMessage } from '../utils/chromeSafe';
import type { AudioStatus } from '../../shared/types';

interface SuggestionCardProps {
  icon: string;
  label: string;
  text: string;
  onCopy?: () => void;
}

function SuggestionCard({ icon, label, text, onCopy }: SuggestionCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopy?.();
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="suggestion-card">
      <div className="suggestion-label">
        <span>{icon}</span>
        <span>{label}</span>
      </div>
      <div className="suggestion-text" onClick={handleCopy} title="Click to copy text">
        {text}
      </div>
      <div className="suggestion-actions">
        <button className="suggestion-btn" onClick={handleCopy}>
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

interface StatusItemProps {
  label: string;
  icon: string;
  status: AudioStatus | 'connected' | 'disconnected' | 'error';
}

function StatusItem({ label, icon, status }: StatusItemProps) {
  const dotClass =
    status === 'active' || status === 'connected'
      ? 'active'
      : status === 'error'
      ? 'error'
      : 'inactive';

  return (
    <div className="status-item">
      <span>{icon}</span>
      <div className={`status-dot ${dotClass}`} />
      <span>{label}</span>
    </div>
  );
}

export function WingmanWidget() {
  const {
    assistantStatus,
    micStatus,
    tabAudioStatus,
    deepgramLocalStatus,
    suggestion,
    suggestionHistory,
    isAiProcessing,
    isMinimized,
    isPaused,
    isPinned,
    isHovered,
    showHistory,
    opacity,
    setOpacity,
    remoteTranscript,
    localTranscript,
    currentSpeakerName,
    userName,
    setUserName,
    togglePause,
    togglePin,
    setHovered,
    setShowHistory,
    restoreSuggestion,
    statusMessage,
    initSteps,
    englishCoachMode,
    setMinimized,
    setVisible,
    updateStatus,
  } = useWingmanStore();

  const widgetRef = useRef<HTMLDivElement>(null);
  const dragState = useRef({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const posRef = useRef({
    x: Math.max(20, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 360),
    y: 80,
  });
  const sizeRef = useRef({ width: 350, height: 490 });
  const resizeState = useRef<{
    resizing: boolean;
    handle: string;
    startX: number;
    startY: number;
    origW: number;
    origH: number;
    origX: number;
    origY: number;
  }>({
    resizing: false,
    handle: '',
    startX: 0,
    startY: 0,
    origW: 0,
    origH: 0,
    origX: 0,
    origY: 0,
  });

  

  const [showSettings, setShowSettings] = useState(false);
  const [showAutomation, setShowAutomation] = useState(false);
  const [showRoomMgmt, setShowRoomMgmt] = useState(false);
  const [activeAiProvider, setActiveAiProvider] = useState<'gemini' | 'groq'>('groq');
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [groqKeyInput, setGroqKeyInput] = useState('');
  const [groqModelInput, setGroqModelInput] = useState('llama-3.3-70b-versatile');
  const [languageInput, setLanguageInput] = useState('Hinglish');
  const [dgKeyInput, setDgKeyInput] = useState('');
  const [userNameInput, setUserNameInput] = useState(userName || '');
  const [keySavedMessage, setKeySavedMessage] = useState('');

  // True Glass Material Architecture
  // Transparency: 0.0 (Solid) to 1.0 (100% Clear / Real Background Visible)
  const [glassTransparency, setGlassTransparency] = useState(0.80);
  const [glassTintColor, setGlassTintColor] = useState('#0d101c');
  const [glassTintStrength, setGlassTintStrength] = useState(0.30);
  const [glassBlur, setGlassBlur] = useState(14);
  const [glassHighlight, setGlassHighlight] = useState(true);
  const [glassHighlightStrength, setGlassHighlightStrength] = useState(0.25);
  const [glassBorderOpacity, setGlassBorderOpacity] = useState(0.14);
  const [ghostMode, setGhostMode] = useState(false);
  const [borderless, setBorderless] = useState(false);

  // Realistic Glass Surface Texture
  const [glassTexture, setGlassTexture] = useState<{
    enabled: boolean;
    type: 'clear' | 'frosted' | 'fine_frost' | 'micro_grain' | 'soft_glass' | 'etched';
    intensity: number;
    scale: number;
    distortion: number;
    applyTo: {
      main: boolean;
      cards: boolean;
      buttons: boolean;
    };
  }>({
    enabled: true,
    type: 'frosted',
    intensity: 0.25,
    scale: 1.0,
    distortion: 0.1,
    applyTo: {
      main: true,
      cards: false,
      buttons: false,
    },
  });

  // Automation Customization states
  const [autoEmojiSpeed, setAutoEmojiSpeed] = useState(roomAutomation.settings.emojiSpeed || 250);
  const [autoStatusSpeed, setAutoStatusSpeed] = useState(roomAutomation.settings.statusSpeed || 350);
  const [autoMicSpeed, setAutoMicSpeed] = useState(roomAutomation.settings.micSpeed || 150);
  const [selectedEmojis, setSelectedEmojis] = useState<number[]>(roomAutomation.settings.selectedEmojis || [0, 1, 2, 3, 10, 11]);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>(roomAutomation.settings.selectedStatuses || ['None', 'AFK', 'BRB', 'Busy', '.zZ']);
  const [emojiMode, setEmojiMode] = useState<'random' | 'sequential'>(roomAutomation.settings.emojiMode || 'random');
  const [showEmojiGrid, setShowEmojiGrid] = useState(false);

  const [automationActive, setAutomationActive] = useState({
    emoji: false,
    status: false,
    mic: false,
  });

  // Sync automation state
  useEffect(() => {
    roomAutomation.setOnStateChange(() => {
      setAutomationActive({
        emoji: roomAutomation.isEmojiAutoRunning,
        status: roomAutomation.isStatusAutoRunning,
        mic: roomAutomation.isMicStrobeRunning,
      });
    });
  }, []);

  // Update room automation settings when UI controls change
  const updateAutoEmojiSpeed = (speed: number) => {
    setAutoEmojiSpeed(speed);
    roomAutomation.saveSettings({ emojiSpeed: speed });
    if (roomAutomation.isEmojiAutoRunning) {
      roomAutomation.startEmojiAuto(speed);
    }
  };

  const updateAutoStatusSpeed = (speed: number) => {
    setAutoStatusSpeed(speed);
    roomAutomation.saveSettings({ statusSpeed: speed });
    if (roomAutomation.isStatusAutoRunning) {
      roomAutomation.startStatusAuto(speed);
    }
  };

  const updateAutoMicSpeed = (speed: number) => {
    setAutoMicSpeed(speed);
    roomAutomation.saveSettings({ micSpeed: speed });
    if (roomAutomation.isMicStrobeRunning) {
      roomAutomation.startMicStrobe(speed);
    }
  };

  const toggleEmojiSelection = (id: number) => {
    let next: number[];
    if (selectedEmojis.includes(id)) {
      next = selectedEmojis.filter((e) => e !== id);
    } else {
      next = [...selectedEmojis, id];
    }
    setSelectedEmojis(next);
    roomAutomation.saveSettings({ selectedEmojis: next });
  };

  const toggleStatusSelection = (status: string) => {
    let next: string[];
    if (selectedStatuses.includes(status)) {
      if (selectedStatuses.length === 1) return; // keep at least 1
      next = selectedStatuses.filter((s) => s !== status);
    } else {
      next = [...selectedStatuses, status];
    }
    setSelectedStatuses(next);
    roomAutomation.saveSettings({ selectedStatuses: next });
  };

  // Load API keys, provider and username from storage
  useEffect(() => {
    safeStorageGet([
      'activeAiProvider',
      'geminiApiKey',
      'groqApiKey',
      'groqModel',
      'language',
      'deepgramApiKey',
      'apiKeys',
      'userName',
      'widgetOpacity',
      'glassBlur',
      'themeTint',
      'ghostMode',
      'borderless',
      'widgetSize',
      'widgetPosition',
      'glassTransparency',
      'glassTintColor',
      'glassTintStrength',
      'glassHighlight',
      'glassHighlightStrength',
      'glassBorderOpacity',
      'glassTexture',
      'textureSettings',
    ], (res) => {
      if (res?.glassTransparency !== undefined) setGlassTransparency(res.glassTransparency);
      else if (res?.widgetOpacity !== undefined) setGlassTransparency(Math.max(0, 1 - res.widgetOpacity));
      if (res?.glassTintColor) setGlassTintColor(res.glassTintColor);
      if (res?.glassTintStrength !== undefined) setGlassTintStrength(res.glassTintStrength);
      if (res?.glassHighlight !== undefined) setGlassHighlight(res.glassHighlight);
      if (res?.glassHighlightStrength !== undefined) setGlassHighlightStrength(res.glassHighlightStrength);
      if (res?.glassBorderOpacity !== undefined) setGlassBorderOpacity(res.glassBorderOpacity);
      if (res?.glassTexture) setGlassTexture(res.glassTexture);
      else if (res?.textureSettings) setGlassTexture({ ...glassTexture, ...res.textureSettings });
      if (res?.widgetSize) {
        sizeRef.current = res.widgetSize;
        if (widgetRef.current) {
          widgetRef.current.style.width = `${res.widgetSize.width}px`;
          widgetRef.current.style.height = `${res.widgetSize.height}px`;
        }
      }
      if (res?.widgetPosition) {
        const maxX = typeof window !== 'undefined' ? Math.max(100, window.innerWidth - 340) : 1000;
        const maxY = typeof window !== 'undefined' ? Math.max(100, window.innerHeight - 150) : 700;
        const safeX = Math.max(10, Math.min(maxX, res.widgetPosition.x));
        const safeY = Math.max(10, Math.min(maxY, res.widgetPosition.y));
        posRef.current = { x: safeX, y: safeY };
        if (widgetRef.current) {
          widgetRef.current.style.transform = `translate(${safeX}px, ${safeY}px)`;
        }
      }

      const prov = (res?.activeAiProvider || (res?.groqApiKey ? 'groq' : 'gemini')) as 'gemini' | 'groq';
      const gemini = (res?.geminiApiKey || res?.apiKeys?.geminiApiKey || '').trim();
      const groq = (res?.groqApiKey || res?.apiKeys?.groqApiKey || '').trim();
      const groqModel = (res?.groqModel || 'llama-3.3-70b-versatile').trim();
      const lang = (res?.language || 'Hinglish').trim();
      const dg = (res?.deepgramApiKey || res?.apiKeys?.deepgramApiKey || '').trim();
      const name = (res?.userName || '').trim();

      if (prov) setActiveAiProvider(prov);
      if (gemini) setGeminiKeyInput(gemini);
      if (groq) setGroqKeyInput(groq);
      if (groqModel) setGroqModelInput(groqModel);
      if (lang) setLanguageInput(lang);
      if (dg) setDgKeyInput(dg);
      if (name) {
        setUserNameInput(name);
        setUserName(name);
      }
      if (res?.widgetOpacity !== undefined) {
        setOpacity(res.widgetOpacity);
      }
      if (res?.glassBlur !== undefined) setGlassBlur(res.glassBlur);
      
      if (res?.ghostMode !== undefined) setGhostMode(res.ghostMode);
      if (res?.borderless !== undefined) setBorderless(res.borderless);
    });
  }, [setUserName, setOpacity]);

  // Position
  useEffect(() => {
    if (widgetRef.current) {
      widgetRef.current.style.width = `${sizeRef.current.width}px`;
      widgetRef.current.style.height = `${sizeRef.current.height}px`;
      widgetRef.current.style.transform = `translate(${posRef.current.x}px, ${posRef.current.y}px)`;
    }
  }, []);

  
  const onResizeStart = (handle: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const rs = resizeState.current;
    rs.resizing = true;
    rs.handle = handle;
    rs.startX = e.clientX;
    rs.startY = e.clientY;
    if (widgetRef.current) {
      rs.origW = widgetRef.current.offsetWidth || sizeRef.current.width;
      rs.origH = widgetRef.current.offsetHeight || sizeRef.current.height;
    } else {
      rs.origW = sizeRef.current.width;
      rs.origH = sizeRef.current.height;
    }
    rs.origX = posRef.current.x;
    rs.origY = posRef.current.y;
  };

  // Dragging logic
  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, select, input, a, .wingman-resize-corner')) return;
    const ds = dragState.current;
    ds.dragging = true;
    ds.startX = e.clientX;
    ds.startY = e.clientY;
    ds.origX = posRef.current.x;
    ds.origY = posRef.current.y;
    e.preventDefault();
  }, []);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (dragState.current.dragging) {
        const ds = dragState.current;
        const dx = e.clientX - ds.startX;
        const dy = e.clientY - ds.startY;
        posRef.current = { x: ds.origX + dx, y: ds.origY + dy };
        if (widgetRef.current) {
          widgetRef.current.style.transform = `translate(${posRef.current.x}px, ${posRef.current.y}px)`;
        }
        return;
      }

      if (resizeState.current.resizing) {
        const rs = resizeState.current;
        const dx = e.clientX - rs.startX;
        const dy = e.clientY - rs.startY;
        const MIN_W = 260;
        const MAX_W = Math.max(MIN_W, window.innerWidth - 20);
        const MIN_H = 100;
        const MAX_H = Math.max(MIN_H, window.innerHeight - 20);

        let newW = rs.origW;
        let newH = rs.origH;
        let newX = rs.origX;
        let newY = rs.origY;

        if (rs.handle.includes('e')) {
          newW = Math.max(MIN_W, Math.min(MAX_W, rs.origW + dx));
        } else if (rs.handle.includes('w')) {
          const rawW = rs.origW - dx;
          newW = Math.max(MIN_W, Math.min(MAX_W, rawW));
          newX = rs.origX + (rs.origW - newW);
        }

        if (rs.handle.includes('s')) {
          newH = Math.max(MIN_H, Math.min(MAX_H, rs.origH + dy));
        } else if (rs.handle.includes('n')) {
          const rawH = rs.origH - dy;
          newH = Math.max(MIN_H, Math.min(MAX_H, rawH));
          newY = rs.origY + (rs.origH - newH);
        }

        sizeRef.current = { width: newW, height: newH };
        posRef.current = { x: newX, y: newY };

        if (widgetRef.current) {
          widgetRef.current.style.width = `${newW}px`;
          widgetRef.current.style.height = `${newH}px`;
          widgetRef.current.style.transform = `translate(${newX}px, ${newY}px)`;
        }
      }
    };

    const onMouseUp = () => {
      if (dragState.current.dragging) {
        dragState.current.dragging = false;
        safeStorageSet({ widgetPosition: posRef.current });
      }
      if (resizeState.current.resizing) {
        resizeState.current.resizing = false;
        safeStorageSet({ widgetSize: sizeRef.current, widgetPosition: posRef.current });
      }
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  // Cycle transparency (100% Clear -> 80% Frosted -> 50% Translucent -> 25% Slate -> 0% Solid)
  const cycleOpacity = () => {
    const next = glassTransparency >= 0.95 ? 0.0 : glassTransparency >= 0.75 ? 1.0 : glassTransparency >= 0.45 ? 0.80 : glassTransparency >= 0.20 ? 0.50 : 0.25;
    setGlassTransparency(next);
    safeStorageSet({ glassTransparency: next, widgetOpacity: 1 - next });
  };

  const handleStart = async () => {
    setShowSettings(false);
    setShowAutomation(false);

    const dg = dgKeyInput.trim();
    const gemini = geminiKeyInput.trim();
    const groq = groqKeyInput.trim();
    const groqModel = groqModelInput.trim() || 'llama-3.3-70b-versatile';
    const language = languageInput.trim() || 'Hinglish';

    if (!dg || dg.length < 5) {
      setShowSettings(true);
      updateStatus({
        assistant: 'error',
        message: 'Please enter your Deepgram API Key below to start.',
      });
      return;
    }

    if (!gemini && !groq) {
      setShowSettings(true);
      updateStatus({
        assistant: 'error',
        message: 'Please enter your Groq or Gemini API Key below for AI suggestions.',
      });
      return;
    }

    updateStatus({
      assistant: 'ready',
      mic: 'active',
      tabAudio: 'active',
    });

    safeStorageSet(
      {
        activeAiProvider,
        geminiApiKey: gemini,
        groqApiKey: groq,
        groqModel,
        language,
        deepgramApiKey: dg,
        userName: userNameInput.trim() || userName || '',
        glassTransparency,
        glassTintColor,
        glassTintStrength,
        glassBlur,
        glassHighlight,
        glassHighlightStrength,
        glassBorderOpacity,
        glassTexture,
        ghostMode,
        borderless,
      },
      () => {
        setKeySavedMessage('Settings saved and connected successfully!');
        if (userNameInput.trim()) setUserName(userNameInput.trim());
        setTimeout(() => setKeySavedMessage(''), 3000);
      },
    );

    try {
      await localMicEngine.start(dg);
      remoteAudioEngine.start(dg).catch(() => {});

      safeSendMessage(
        createMessage(EVENTS.START_ASSISTANT, {
          activeAiProvider,
          deepgramApiKey: dg,
          geminiApiKey: gemini,
          groqApiKey: groq,
          groqModel,
          language,
        }),
      );
    } catch (err: any) {
      console.error('Error in handleStart:', err);
      updateStatus({
        assistant: 'error',
        message: err?.message || 'Failed to start microphone.',
      });
    }
  };

  const handleStop = () => {
    localMicEngine.stop();
    remoteAudioEngine.stop();
    roomAutomation.stopAll();
    safeSendMessage(createMessage(EVENTS.STOP_ASSISTANT));
    updateStatus({ assistant: 'idle', message: 'Stopped' });
  };

  const handleRegenerate = () => {
    safeSendMessage(createMessage(EVENTS.AI_REQUEST_STARTED));
  };

  const saveKeysAndConnect = () => {
    const dg = dgKeyInput.trim();
    const gemini = geminiKeyInput.trim();
    const groq = groqKeyInput.trim();
    const groqModel = groqModelInput.trim() || 'llama-3.3-70b-versatile';
    const language = languageInput.trim() || 'Hinglish';

    safeStorageSet(
      {
        activeAiProvider,
        geminiApiKey: gemini,
        groqApiKey: groq,
        groqModel,
        language,
        deepgramApiKey: dg,
        userName: userNameInput.trim() || userName || '',
        glassTransparency,
        glassTintColor,
        glassTintStrength,
        glassBlur,
        glassHighlight,
        glassHighlightStrength,
        glassBorderOpacity,
        glassTexture,
        ghostMode,
        borderless,
      },
      () => {
        setKeySavedMessage('Settings saved!');
        if (userNameInput.trim()) setUserName(userNameInput.trim());
        setTimeout(() => setKeySavedMessage(''), 3000);
        setTimeout(() => {
          setShowSettings(false);
          handleStart();
        }, 200);
      },
    );
  };

  const isRunning = assistantStatus !== 'idle' && assistantStatus !== 'error';
  const isInitializing = assistantStatus === 'initializing';
  const isKeyError =
    assistantStatus === 'error' &&
    (statusMessage?.toLowerCase().includes('deepgram') ||
      statusMessage?.toLowerCase().includes('key') ||
      statusMessage?.toLowerCase().includes('model'));

  // ─── GLASS MATERIAL PHYSICS ENGINE ─────────────────────────────────
  // effectiveTransparency: 1.0 (100% see-through) when ghost mode active & not hovered
  const effectiveTransparency = ghostMode && !isHovered ? 1.0 : glassTransparency;
  const isFullyClear = effectiveTransparency >= 0.99;

  // Background Alpha = (1 - Transparency) * TintStrength
  // When transparency is 100% (1.0), alpha is 0.0 (completely clear, real background 100% visible)
  // When transparency is 80% (0.8) and tintStrength is 20% (0.2), alpha is 0.04
  const backgroundAlpha = (1.0 - effectiveTransparency) * glassTintStrength;
  const glassBg = backgroundAlpha <= 0.003 ? 'transparent' : hexToRgba(glassTintColor, backgroundAlpha);

  // Glass Border: Subtle rim light on the edge of the glass
  const effectiveBorderAlpha = borderless || isFullyClear
    ? 0
    : Math.max(0.015, (1.0 - effectiveTransparency * 0.7) * glassBorderOpacity);
  const glassBorder = effectiveBorderAlpha <= 0.003 ? 'none' : `1px solid rgba(255, 255, 255, ${effectiveBorderAlpha.toFixed(3)})`;

  // Glass Surface Highlight: Subtle top rim reflection
  const innerHighlight = glassHighlight && !isFullyClear
    ? `inset 0 1px 0 0 rgba(255, 255, 255, ${(glassHighlightStrength * 0.25).toFixed(3)}), inset 0 -1px 0 0 rgba(0, 0, 0, ${(glassHighlightStrength * 0.10).toFixed(3)})`
    : 'none';
  const shadowAlpha = (0.35 * (1.0 - effectiveTransparency * 0.6)).toFixed(3);
  const glassShadow = `0 8px 32px 0 rgba(0, 0, 0, ${shadowAlpha})`;
  const fullBoxShadow = innerHighlight !== 'none' ? `${innerHighlight}, ${glassShadow}` : glassShadow;

  // Backdrop Blur Filter
  const backdropFilter = isFullyClear && (!glassTexture.enabled || glassTexture.type === 'clear')
    ? 'none'
    : `blur(${glassBlur}px) saturate(160%) brightness(100%)`;

  return (
    <div
      className={`wingman-widget${isMinimized ? ' minimized' : ''}`}
      ref={widgetRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        background: glassBg,
        border: glassBorder,
        boxShadow: fullBoxShadow,
        backdropFilter: backdropFilter,
        WebkitBackdropFilter: backdropFilter,
        transition: 'background 0.2s ease, opacity 0.2s ease, backdrop-filter 0.2s ease, border 0.2s ease',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      
      {/* Glass Material Texture Overlay */}
      {glassTexture.enabled && glassTexture.type !== 'clear' && glassTexture.applyTo.main && (
        <div
          className="glass-texture-overlay"
          style={{
            backgroundImage: getGlassTextureSvg(glassTexture.type, glassTexture.scale),
            opacity: glassTexture.intensity * 0.45,
            backgroundRepeat: 'repeat',
            backgroundSize: '160px 160px',
          }}
        />
      )}

      {/* 8-Point 2D Resize Handles */}
      {!isMinimized && (
        <>
          <div className="resize-handle resize-handle-n" onMouseDown={(e) => onResizeStart('n', e)} />
          <div className="resize-handle resize-handle-s" onMouseDown={(e) => onResizeStart('s', e)} />
          <div className="resize-handle resize-handle-e" onMouseDown={(e) => onResizeStart('e', e)} />
          <div className="resize-handle resize-handle-w" onMouseDown={(e) => onResizeStart('w', e)} />
          <div className="resize-handle resize-handle-ne" onMouseDown={(e) => onResizeStart('ne', e)} />
          <div className="resize-handle resize-handle-nw" onMouseDown={(e) => onResizeStart('nw', e)} />
          <div className="resize-handle resize-handle-se" onMouseDown={(e) => onResizeStart('se', e)} />
          <div className="resize-handle resize-handle-sw" onMouseDown={(e) => onResizeStart('sw', e)} />
        </>
      )}

      {/* Header */}
      <div className="wingman-header" onMouseDown={onMouseDown}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '22px', height: '22px' }}>
            <svg width="22" height="22" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ filter: 'drop-shadow(0 0 4px rgba(168,85,247,0.6))', animation: 'wingman-pulse 2s infinite alternate' }}>
              <path d="M50 10 C30 10 15 25 15 45 C15 55 20 65 30 70 L30 85 C30 87 32 90 35 90 C38 90 40 87 40 85 L40 75 C43 76 46 76 50 76 C70 76 85 60 85 40 C85 20 70 10 50 10 Z" fill="url(#grad1)" />
              <path d="M35 40 C35 37 37 35 40 35 C43 35 45 37 45 40 C45 43 43 45 40 45 C37 45 35 43 35 40 Z" fill="#fff" />
              <path d="M55 40 C55 37 57 35 60 35 C63 35 65 37 65 40 C65 43 63 45 60 45 C57 45 55 43 55 40 Z" fill="#fff" />
              <path d="M42 55 Q50 62 58 55" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
              <defs>
                <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#818cf8" />
                  <stop offset="100%" stopColor="#c084fc" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <span className="wingman-title">MORPHINE ASSISTANT</span>
          {isPaused && (
            <span
              style={{
                fontSize: 9.5,
                background: 'rgba(234, 179, 8, 0.25)',
                color: '#fde047',
                border: '1px solid rgba(234, 179, 8, 0.4)',
                padding: '1px 5px',
                borderRadius: 4,
                fontWeight: 700,
              }}
            >
              PAUSED
            </span>
          )}
          {isPinned && (
            <span
              style={{
                fontSize: 9.5,
                background: 'rgba(59, 130, 246, 0.25)',
                color: '#93c5fd',
                border: '1px solid rgba(59, 130, 246, 0.4)',
                padding: '1px 5px',
                borderRadius: 4,
                fontWeight: 700,
              }}
            >
              PINNED
            </span>
          )}
          {(automationActive.emoji || automationActive.status || automationActive.mic) && (
            <span
              style={{
                fontSize: 9.5,
                background: 'rgba(236, 72, 153, 0.25)',
                color: '#f472b6',
                border: '1px solid rgba(236, 72, 153, 0.4)',
                padding: '1px 5px',
                borderRadius: 4,
                fontWeight: 700,
                animation: 'wingman-pulse 1s infinite alternate',
              }}
            >
              ⚡ AUTO
            </span>
          )}
        </div>

        <div className="wingman-header-actions">
          {/* Bulk Room Management & Moderation Button */}
          <button
            className="wingman-icon-btn"
            onClick={() => {
              setShowRoomMgmt(!showRoomMgmt);
              setShowAutomation(false);
              setShowSettings(false);
              setShowHistory(false);
            }}
            title="👥 Bulk Room Management & Automation (Mute, Kick, Roles)"
            style={{
              color: showRoomMgmt ? '#818cf8' : 'rgba(255, 255, 255, 0.6)',
              background: showRoomMgmt ? 'rgba(99, 102, 241, 0.2)' : 'transparent',
            }}
          >
            👥
          </button>

          {/* Automation & Fun Actions Button */}
          <button
            className="wingman-icon-btn"
            onClick={() => {
              setShowAutomation(!showAutomation);
              setShowRoomMgmt(false);
              setShowSettings(false);
              setShowHistory(false);
            }}
            title="⚡ Automation & Fun Actions (Auto Emojis, Auto Status, Mic Disco)"
            style={{
              color: showAutomation || automationActive.emoji || automationActive.status || automationActive.mic ? '#f472b6' : 'rgba(255, 255, 255, 0.6)',
              background: showAutomation ? 'rgba(236, 72, 153, 0.2)' : 'transparent',
            }}
          >
            ⚡
          </button>

          {/* Transparency Cycler */}
          <button
            className="wingman-icon-btn"
            onClick={cycleOpacity}
            title={`Widget Transparency: ${Math.round((1 - opacity) * 100)}% (Click to toggle)`}
            style={{
              color: opacity < 0.7 ? '#a5b4fc' : 'rgba(255, 255, 255, 0.6)',
            }}
          >
            🪟
          </button>

          {/* Pause / Resume Audio Listener */}
          {isRunning && (
            <button
              className="wingman-icon-btn"
              onClick={togglePause}
              title={isPaused ? 'Resume Audio Listening' : 'Pause Audio Listening'}
              style={{
                color: isPaused ? '#fde047' : '#94a3b8',
                background: isPaused ? 'rgba(234, 179, 8, 0.2)' : 'transparent',
              }}
            >
              {isPaused ? '▶' : '⏸'}
            </button>
          )}

          {/* Pin / Lock Suggestions */}
          {isRunning && suggestion && (
            <button
              className="wingman-icon-btn"
              onClick={togglePin}
              title={isPinned ? 'Unpin Suggestions (Allow Auto-Refresh)' : 'Pin Suggestions (Freeze while Reading)'}
              style={{
                color: isPinned ? '#60a5fa' : '#94a3b8',
                background: isPinned ? 'rgba(59, 130, 246, 0.2)' : 'transparent',
              }}
            >
              {isPinned ? '📌' : '📍'}
            </button>
          )}

          {/* History Drawer */}
          {isRunning && suggestionHistory.length > 0 && (
            <button
              className="wingman-icon-btn"
              onClick={() => {
                setShowHistory(!showHistory);
                setShowRoomMgmt(false);
                setShowSettings(false);
                setShowAutomation(false);
              }}
              title="View Previous Suggestions History"
              style={{
                color: showHistory ? '#a78bfa' : '#94a3b8',
                background: showHistory ? 'rgba(167, 139, 250, 0.2)' : 'transparent',
              }}
            >
              🕒
            </button>
          )}

          {isRunning && (
            <button className="wingman-icon-btn" onClick={handleStop} title="Stop Assistant">
              ⏹
            </button>
          )}
          <button
            className="wingman-icon-btn"
            onClick={() => {
              setShowSettings(!showSettings);
              setShowRoomMgmt(false);
              setShowAutomation(false);
              setShowHistory(false);
            }}
            title="Configure Settings & API Keys"
          >
            ⚙
          </button>
          <button className="wingman-icon-btn" onClick={() => setMinimized(!isMinimized)} title="Minimize">
            {isMinimized ? '▲' : '▼'}
          </button>
          <button className="wingman-icon-btn" onClick={() => setVisible(false)} title="Close">
            ✕
          </button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {/* Paused Notification Banner */}
          {isRunning && isPaused && (
            <div
              style={{
                background: 'rgba(234, 179, 8, 0.12)',
                borderBottom: '1px solid rgba(234, 179, 8, 0.25)',
                backdropFilter: 'blur(8px)',
                padding: '6px 10px',
                fontSize: 11,
                color: '#fef08a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span>⏸ Audio listening paused</span>
              <button
                onClick={togglePause}
                style={{
                  background: '#eab308',
                  color: '#000',
                  border: 'none',
                  borderRadius: 4,
                  padding: '2px 8px',
                  fontWeight: 700,
                  fontSize: 10,
                  cursor: 'pointer',
                }}
              >
                ▶ Resume
              </button>
            </div>
          )}

          {/* BULK ROOM MANAGEMENT & AUTOMATION PANEL */}
          {showRoomMgmt && (
            <BulkManagementPanel localUserName={userName || userNameInput || ''} />
          )}

          {/* AUTOMATION & FUN ROOM TOOLS DRAWER (ADVANCED & TURBO SPEED) */}
          {showAutomation && (
            <div className="wingman-body" style={{ maxHeight: 420, overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#f472b6', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>⚡ Room Automation & Turbo Tools</span>
                </div>
                <button className="wingman-icon-btn" onClick={() => setShowAutomation(false)}>
                  ✕
                </button>
              </div>

              <div className="automation-grid">
              {/* 1. ULTRA-FAST CONTINUOUS EMOJI REACTIONS */}
              <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: '10px 12px', border: '1px solid rgba(255,255,255,0.1)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#fbcfe8' }}>
                    🎭 Auto Emoji Reaction Loop
                  </span>
                  <span style={{ fontSize: 10, fontWeight: 700, color: automationActive.emoji ? '#4ade80' : '#94a3b8' }}>
                    {automationActive.emoji ? `● Running (${autoEmojiSpeed}ms)` : '○ Stopped'}
                  </span>
                </div>

                {/* Speed Slider & Presets */}
                <div style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(255,255,255,0.7)', marginBottom: 2 }}>
                    <span>Speed / Interval:</span>
                    <span style={{ color: '#f472b6', fontWeight: 700 }}>{autoEmojiSpeed} ms</span>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="2000"
                    step="25"
                    value={autoEmojiSpeed}
                    onChange={(e) => updateAutoEmojiSpeed(Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#ec4899', cursor: 'pointer' }}
                  />
                  <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                    <button className="suggestion-btn" style={{ fontSize: 9.5, padding: '2px 5px' }} onClick={() => updateAutoEmojiSpeed(80)}>
                      ⚡ 80ms Turbo
                    </button>
                    <button className="suggestion-btn" style={{ fontSize: 9.5, padding: '2px 5px' }} onClick={() => updateAutoEmojiSpeed(200)}>
                      🔥 200ms
                    </button>
                    <button className="suggestion-btn" style={{ fontSize: 9.5, padding: '2px 5px' }} onClick={() => updateAutoEmojiSpeed(500)}>
                      ⏱ 500ms
                    </button>
                    <button className="suggestion-btn" style={{ fontSize: 9.5, padding: '2px 5px' }} onClick={() => updateAutoEmojiSpeed(1000)}>
                      1.0s
                    </button>
                  </div>
                </div>

                {/* Emoji Mode & Emoji Selection */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      className="suggestion-btn"
                      style={{
                        fontSize: 10,
                        padding: '2px 6px',
                        background: emojiMode === 'random' ? 'rgba(236, 72, 153, 0.4)' : 'rgba(255,255,255,0.08)',
                      }}
                      onClick={() => {
                        setEmojiMode('random');
                        roomAutomation.saveSettings({ emojiMode: 'random' });
                      }}
                    >
                      🎲 Random
                    </button>
                    <button
                      className="suggestion-btn"
                      style={{
                        fontSize: 10,
                        padding: '2px 6px',
                        background: emojiMode === 'sequential' ? 'rgba(236, 72, 153, 0.4)' : 'rgba(255,255,255,0.08)',
                      }}
                      onClick={() => {
                        setEmojiMode('sequential');
                        roomAutomation.saveSettings({ emojiMode: 'sequential' });
                      }}
                    >
                      🌊 Wave Seq
                    </button>
                  </div>
                  <button
                    className="suggestion-btn"
                    style={{ fontSize: 10, padding: '2px 6px' }}
                    onClick={() => setShowEmojiGrid(!showEmojiGrid)}
                  >
                    {showEmojiGrid ? '▲ Hide Picker' : `▼ Customize Emojis (${selectedEmojis.length}/24)`}
                  </button>
                </div>

                {/* Quick Emoji Presets */}
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 6 }}>
                  <button
                    className="suggestion-btn"
                    style={{ fontSize: 9.5, padding: '2px 5px', color: '#f472b6' }}
                    onClick={() => {
                      const all = FREE4TALK_EMOJI_LIST.map((e) => e.id);
                      setSelectedEmojis(all);
                      roomAutomation.saveSettings({ selectedEmojis: all });
                    }}
                  >
                    🌟 All 24
                  </button>
                  <button
                    className="suggestion-btn"
                    style={{ fontSize: 9.5, padding: '2px 5px' }}
                    onClick={() => {
                      const sel = [0, 1, 10, 22]; // Love, Star Eyes, Heart, Kiss
                      setSelectedEmojis(sel);
                      roomAutomation.saveSettings({ selectedEmojis: sel });
                    }}
                  >
                    💖 Romance
                  </button>
                  <button
                    className="suggestion-btn"
                    style={{ fontSize: 9.5, padding: '2px 5px' }}
                    onClick={() => {
                      const sel = [2, 3, 9, 11, 23]; // XD, Laugh, Clap, Party, Sweat Smile
                      setSelectedEmojis(sel);
                      roomAutomation.saveSettings({ selectedEmojis: sel });
                    }}
                  >
                    😂 Funny
                  </button>
                  <button
                    className="suggestion-btn"
                    style={{ fontSize: 9.5, padding: '2px 5px' }}
                    onClick={() => {
                      const sel = [4, 5, 6, 7, 8, 18]; // Shock, Scream, Huff, Cry, Angry, Toxic
                      setSelectedEmojis(sel);
                      roomAutomation.saveSettings({ selectedEmojis: sel });
                    }}
                  >
                    🔥 Drama
                  </button>
                </div>

                {/* Interactive Emoji Grid Picker */}
                {showEmojiGrid && (
                  <div style={{ background: 'rgba(0,0,0,0.4)', borderRadius: 8, padding: 6, marginBottom: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#94a3b8', marginBottom: 4 }}>
                      <span>Toggle any emoji on/off:</span>
                      <span style={{ cursor: 'pointer', color: '#c7d2fe' }} onClick={() => {
                        setSelectedEmojis([0, 1, 2, 3, 10, 11]);
                        roomAutomation.saveSettings({ selectedEmojis: [0, 1, 2, 3, 10, 11] });
                      }}>Reset Default</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4 }}>
                      {FREE4TALK_EMOJI_LIST.map((em) => {
                        const isSel = selectedEmojis.includes(em.id);
                        return (
                          <div
                            key={em.id}
                            onClick={() => toggleEmojiSelection(em.id)}
                            style={{
                              fontSize: 16,
                              padding: '4px 0',
                              textAlign: 'center',
                              borderRadius: 6,
                              cursor: 'pointer',
                              background: isSel ? 'rgba(236, 72, 153, 0.35)' : 'rgba(255,255,255,0.05)',
                              border: isSel ? '1px solid #f472b6' : '1px solid transparent',
                              transform: isSel ? 'scale(1.05)' : 'scale(1)',
                            }}
                            title={em.label}
                          >
                            {em.icon}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Start / Stop Toggle */}
                <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                  <button
                    className="suggestion-btn"
                    style={{
                      flex: 1,
                      padding: '6px 10px',
                      background: automationActive.emoji ? 'rgba(239, 68, 68, 0.25)' : 'rgba(255, 255, 255, 0.12)', border: '1px solid rgba(255, 255, 255, 0.18)', boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.15)',
                      borderColor: automationActive.emoji ? '#f87171' : '#f472b6',
                      color: '#fff',
                      fontWeight: 700,
                      fontSize: 12,
                    }}
                    onClick={() => roomAutomation.toggleEmojiAuto(autoEmojiSpeed)}
                  >
                    {automationActive.emoji ? '⏹ Stop Reaction Loop' : `▶ Start Reaction Loop (${selectedEmojis.length} Emojis)`}
                  </button>
                </div>

                {/* Instant Burst Actions */}
                <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 3 }}>Instant 8x Bursts:</div>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  <button className="suggestion-btn" style={{ fontSize: 10, padding: '3px 6px' }} onClick={() => roomAutomation.triggerBurst(0, 8)}>
                    😍 Love
                  </button>
                  <button className="suggestion-btn" style={{ fontSize: 10, padding: '3px 6px' }} onClick={() => roomAutomation.triggerBurst(3, 8)}>
                    😂 Laugh
                  </button>
                  <button className="suggestion-btn" style={{ fontSize: 10, padding: '3px 6px' }} onClick={() => roomAutomation.triggerBurst(10, 8)}>
                    💖 Heart
                  </button>
                  <button className="suggestion-btn" style={{ fontSize: 10, padding: '3px 6px' }} onClick={() => roomAutomation.triggerBurst(11, 8)}>
                    🎉 Party
                  </button>
                  <button className="suggestion-btn" style={{ fontSize: 10, padding: '3px 6px' }} onClick={() => roomAutomation.triggerBurst(9, 8)}>
                    👏 Clap
                  </button>
                  <button className="suggestion-btn" style={{ fontSize: 10, padding: '3px 6px' }} onClick={() => roomAutomation.triggerBurst(22, 8)}>
                    💋 Kiss
                  </button>
                  <button className="suggestion-btn" style={{ fontSize: 10, padding: '3px 6px' }} onClick={() => roomAutomation.triggerBurst(5, 8)}>
                    😱 Scream
                  </button>
                  <button className="suggestion-btn" style={{ fontSize: 10, padding: '3px 6px' }} onClick={() => roomAutomation.triggerBurst(7, 8)}>
                    😭 Cry
                  </button>
                  <button className="suggestion-btn" style={{ fontSize: 10, padding: '3px 6px' }} onClick={() => roomAutomation.triggerBurst(8, 8)}>
                    😡 Angry
                  </button>
                  <button className="suggestion-btn" style={{ fontSize: 10, padding: '3px 6px' }} onClick={() => roomAutomation.triggerBurst(18, 8)}>
                    🖕 Toxic
                  </button>
                </div>
              </div>

              {/* 2. ULTRA-FAST CONTINUOUS STATUS CHANGER (DISCO STATUS) */}
              <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: '10px 12px', border: '1px solid rgba(255,255,255,0.1)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#c7d2fe' }}>
                    🔄 Auto Status Changer (Disco)
                  </span>
                  <span style={{ fontSize: 10, fontWeight: 700, color: automationActive.status ? '#4ade80' : '#94a3b8' }}>
                    {automationActive.status ? `● Cycling (${autoStatusSpeed}ms)` : '○ Stopped'}
                  </span>
                </div>

                {/* Speed Slider & Presets */}
                <div style={{ marginBottom: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(255,255,255,0.7)', marginBottom: 2 }}>
                    <span>Cycle Speed / Interval:</span>
                    <span style={{ color: '#818cf8', fontWeight: 700 }}>{autoStatusSpeed} ms</span>
                  </div>
                  <input
                    type="range"
                    min="80"
                    max="2500"
                    step="25"
                    value={autoStatusSpeed}
                    onChange={(e) => updateAutoStatusSpeed(Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#6366f1', cursor: 'pointer' }}
                  />
                  <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                    <button className="suggestion-btn" style={{ fontSize: 9.5, padding: '2px 5px' }} onClick={() => updateAutoStatusSpeed(120)}>
                      ⚡ 120ms Turbo
                    </button>
                    <button className="suggestion-btn" style={{ fontSize: 9.5, padding: '2px 5px' }} onClick={() => updateAutoStatusSpeed(300)}>
                      🔥 300ms
                    </button>
                    <button className="suggestion-btn" style={{ fontSize: 9.5, padding: '2px 5px' }} onClick={() => updateAutoStatusSpeed(800)}>
                      ⏱ 800ms
                    </button>
                  </div>
                </div>

                {/* Status Quick Presets */}
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 6 }}>
                  <button
                    className="suggestion-btn"
                    style={{ fontSize: 9.5, padding: '2px 5px', color: '#a5b4fc' }}
                    onClick={() => {
                      const all = ['None', 'AFK', 'BRB', 'Busy', '.zZ'];
                      setSelectedStatuses(all);
                      roomAutomation.saveSettings({ selectedStatuses: all });
                    }}
                  >
                    🌈 All 5 Disco
                  </button>
                  <button
                    className="suggestion-btn"
                    style={{ fontSize: 9.5, padding: '2px 5px' }}
                    onClick={() => {
                      const sel = ['AFK', 'BRB', 'Busy'];
                      setSelectedStatuses(sel);
                      roomAutomation.saveSettings({ selectedStatuses: sel });
                    }}
                  >
                    ⚡ AFK + BRB + Busy
                  </button>
                  <button
                    className="suggestion-btn"
                    style={{ fontSize: 9.5, padding: '2px 5px' }}
                    onClick={() => {
                      const sel = ['BRB', '.zZ'];
                      setSelectedStatuses(sel);
                      roomAutomation.saveSettings({ selectedStatuses: sel });
                    }}
                  >
                    😴 BRB + Sleep
                  </button>
                </div>

                {/* Status selector tags */}
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
                  {['None', 'AFK', 'BRB', 'Busy', '.zZ'].map((st) => {
                    const isSel = selectedStatuses.includes(st);
                    return (
                      <button
                        key={st}
                        className="suggestion-btn"
                        style={{
                          fontSize: 10.5,
                          padding: '3px 8px',
                          background: isSel ? 'rgba(99, 102, 241, 0.45)' : 'rgba(255,255,255,0.06)',
                          borderColor: isSel ? '#818cf8' : 'rgba(255,255,255,0.1)',
                          color: isSel ? '#fff' : '#94a3b8',
                          fontWeight: isSel ? 700 : 500,
                        }}
                        onClick={() => toggleStatusSelection(st)}
                      >
                        {isSel ? '✓ ' : ''}{st === 'None' ? 'None (Clear)' : st}
                      </button>
                    );
                  })}
                </div>

                <button
                  className="suggestion-btn"
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    background: automationActive.status ? 'rgba(239, 68, 68, 0.25)' : 'rgba(255, 255, 255, 0.12)', border: '1px solid rgba(255, 255, 255, 0.18)', boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.15)',
                    borderColor: automationActive.status ? '#f87171' : '#818cf8',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: 12,
                  }}
                  onClick={() => roomAutomation.toggleStatusAuto(autoStatusSpeed)}
                >
                  {automationActive.status ? '⏹ Stop Status Loop' : `▶ Start Status Loop (${selectedStatuses.length} Statuses)`}
                </button>
              </div>

              {/* 3. ULTRA-FAST MIC STROBE / FLASHER */}
              <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: '10px 12px', border: '1px solid rgba(255,255,255,0.1)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#fef08a' }}>
                    🎙️ Ultra-Fast Mic Flasher (Disco Mute)
                  </span>
                  <span style={{ fontSize: 10, fontWeight: 700, color: automationActive.mic ? '#4ade80' : '#94a3b8' }}>
                    {automationActive.mic ? `● Strobing (${autoMicSpeed}ms)` : '○ Stopped'}
                  </span>
                </div>

                {/* Speed Slider & Presets */}
                <div style={{ marginBottom: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(255,255,255,0.7)', marginBottom: 2 }}>
                    <span>Strobe Frequency:</span>
                    <span style={{ color: '#facc15', fontWeight: 700 }}>{autoMicSpeed} ms</span>
                  </div>
                  <input
                    type="range"
                    min="40"
                    max="1000"
                    step="20"
                    value={autoMicSpeed}
                    onChange={(e) => updateAutoMicSpeed(Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#eab308', cursor: 'pointer' }}
                  />
                  <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                    <button className="suggestion-btn" style={{ fontSize: 9.5, padding: '2px 5px' }} onClick={() => updateAutoMicSpeed(60)}>
                      ⚡ 60ms Insane
                    </button>
                    <button className="suggestion-btn" style={{ fontSize: 9.5, padding: '2px 5px' }} onClick={() => updateAutoMicSpeed(150)}>
                      🔥 150ms Fast
                    </button>
                    <button className="suggestion-btn" style={{ fontSize: 9.5, padding: '2px 5px' }} onClick={() => updateAutoMicSpeed(400)}>
                      ⏱ 400ms Normal
                    </button>
                  </div>
                </div>

                <button
                  className="suggestion-btn"
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    background: automationActive.mic ? 'rgba(239, 68, 68, 0.25)' : 'rgba(255, 255, 255, 0.12)', border: '1px solid rgba(255, 255, 255, 0.18)', boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.15)',
                    borderColor: automationActive.mic ? '#f87171' : '#facc15',
                    color: '#000',
                    fontWeight: 800,
                    fontSize: 12,
                  }}
                  onClick={() => roomAutomation.toggleMicStrobe(autoMicSpeed)}
                >
                  {automationActive.mic ? '⏹ Stop Mic Strobe' : '▶ Start Mic Strobe'}
                </button>
              </div>
              </div>
            </div>
          )}

          {/* Suggestions History Modal */}
          {showHistory && (
            <div className="wingman-body" style={{ maxHeight: 320, overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#c7d2fe' }}>
                  🕒 Past Suggestions History ({suggestionHistory.length})
                </div>
                <button
                  className="wingman-icon-btn"
                  onClick={() => setShowHistory(false)}
                  style={{ fontSize: 11 }}
                >
                  ✕ Close
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {suggestionHistory.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    style={{
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: 8,
                      padding: 8,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#94a3b8', marginBottom: 4 }}>
                      <span>👤 {item.speakerName || 'Speaker'}</span>
                      <span>{new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#f8fafc', marginBottom: 6 }}>
                      "{item.suggestion.reply}"
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        className="suggestion-btn"
                        style={{ fontSize: 10, padding: '3px 6px' }}
                        onClick={() => navigator.clipboard.writeText(item.suggestion.reply)}
                      >
                        📋 Copy Reply
                      </button>
                      <button
                        className="suggestion-btn"
                        style={{ fontSize: 10, padding: '3px 6px' }}
                        onClick={() => restoreSuggestion(item.suggestion)}
                      >
                        👁 View Details
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Settings / API Keys Modal inside Widget */}
          {!showAutomation && !showHistory && showSettings && (
            <div className="wingman-body">
              <div style={{ fontSize: 12, fontWeight: 700, color: '#c7d2fe', marginBottom: 4 }}>
                ⚙ Profile & Appearance Configuration
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                    Your Display Name (Local Speaker)
                  </div>
                  <input
                    type="text"
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 6,
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.15)',
                      color: '#fff',
                      fontSize: 11,
                      outline: 'none',
                    }}
                    placeholder="e.g. Sushmita"
                    value={userNameInput}
                    onChange={(e) => setUserNameInput(e.target.value)}
                  />
                </div>

                {/* 🪟 Glass Material & Optics */}
                <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 10, padding: 10, border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#c7d2fe' }}>
                      🪟 Glass Material & Optics
                    </span>
                    <span style={{ fontSize: 10, color: '#a5b4fc', fontWeight: 700 }}>
                      {Math.round(glassTransparency * 100)}% Transparent
                    </span>
                  </div>

                  {/* 1. Background Transparency Slider */}
                  <div style={{ marginBottom: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                      <span>Background Visibility / Transparency:</span>
                      <span style={{ color: '#818cf8', fontWeight: 700 }}>
                        {glassTransparency >= 0.99 ? '100% Clear Float' : `${Math.round(glassTransparency * 100)}% Transparent`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.0"
                      max="1.0"
                      step="0.02"
                      value={glassTransparency}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setGlassTransparency(val);
                        safeStorageSet({ glassTransparency: val, widgetOpacity: 1 - val });
                      }}
                      style={{
                        width: '100%',
                        accentColor: '#6366f1',
                        cursor: 'pointer',
                      }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 8.5, color: 'rgba(255,255,255,0.4)', marginTop: 1 }}>
                      <span>0% (Solid)</span>
                      <span>50% (Translucent)</span>
                      <span>100% (Pure Clear Glass)</span>
                    </div>
                  </div>

                  {/* 5 Quick Glass Material Presets */}
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
                    {[
                      { label: '💎 100% Clear', val: 1.0 },
                      { label: '🧊 80% Frosted', val: 0.80 },
                      { label: '🌌 50% Glass', val: 0.50 },
                      { label: '🌑 25% Slate', val: 0.25 },
                      { label: '🖤 0% Solid', val: 0.0 },
                    ].map((p) => (
                      <button
                        key={p.label}
                        className="suggestion-btn"
                        style={{
                          fontSize: 9.5,
                          padding: '2px 5px',
                          background: Math.abs(glassTransparency - p.val) < 0.08 ? 'rgba(99, 102, 241, 0.4)' : 'rgba(255,255,255,0.06)',
                          borderColor: Math.abs(glassTransparency - p.val) < 0.08 ? '#818cf8' : 'rgba(255,255,255,0.1)',
                          color: Math.abs(glassTransparency - p.val) < 0.08 ? '#fff' : '#c7d2fe',
                          fontWeight: 700,
                        }}
                        onClick={() => {
                          setGlassTransparency(p.val);
                          safeStorageSet({ glassTransparency: p.val, widgetOpacity: 1 - p.val });
                        }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {/* 2. Glass Tint Color & Custom Color Picker */}
                  <div style={{ marginBottom: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 3 }}>
                      <span>🎨 Glass Tint Color</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span style={{ fontSize: 9, color: '#94a3b8' }}>Custom:</span>
                        <input
                          type="color"
                          value={glassTintColor}
                          onChange={(e) => {
                            setGlassTintColor(e.target.value);
                            safeStorageSet({ glassTintColor: e.target.value });
                          }}
                          style={{
                            width: 20,
                            height: 18,
                            padding: 0,
                            border: '1px solid rgba(255,255,255,0.2)',
                            borderRadius: 4,
                            cursor: 'pointer',
                            background: 'transparent',
                          }}
                          title="Choose custom glass tint color"
                        />
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {[
                        { color: '#0d101c', label: '🌑 Obsidian' },
                        { color: '#ffffff', label: '⚪ Crystal' },
                        { color: '#4338ca', label: '🔮 Indigo' },
                        { color: '#2563eb', label: '💎 Blue' },
                        { color: '#db2777', label: '🌸 Rose' },
                        { color: '#059669', label: '🍃 Emerald' },
                        { color: '#475569', label: '🌑 Slate' },
                      ].map((t) => (
                        <button
                          key={t.color}
                          className="suggestion-btn"
                          style={{
                            fontSize: 9.5,
                            padding: '2px 6px',
                            background: glassTintColor.toLowerCase() === t.color.toLowerCase() ? 'rgba(99, 102, 241, 0.45)' : 'rgba(255,255,255,0.06)',
                            borderColor: glassTintColor.toLowerCase() === t.color.toLowerCase() ? '#818cf8' : 'rgba(255,255,255,0.1)',
                            color: glassTintColor.toLowerCase() === t.color.toLowerCase() ? '#fff' : '#94a3b8',
                          }}
                          onClick={() => {
                            setGlassTintColor(t.color);
                            safeStorageSet({ glassTintColor: t.color });
                          }}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 3. Glass Tint Strength */}
                  <div style={{ marginBottom: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                      <span>💧 Glass Tint Strength:</span>
                      <span style={{ color: '#818cf8', fontWeight: 700 }}>{Math.round(glassTintStrength * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.05"
                      max="0.80"
                      step="0.02"
                      value={glassTintStrength}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setGlassTintStrength(val);
                        safeStorageSet({ glassTintStrength: val });
                      }}
                      style={{ width: '100%', accentColor: '#818cf8', cursor: 'pointer' }}
                    />
                  </div>

                  {/* 4. Backdrop Blur / Frosting Slider */}
                  <div style={{ marginBottom: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                      <span>🌫 Backdrop Blur / Frosting:</span>
                      <span style={{ color: '#818cf8', fontWeight: 700 }}>{glassBlur}px</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="30"
                      step="2"
                      value={glassBlur}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        setGlassBlur(val);
                        safeStorageSet({ glassBlur: val });
                      }}
                      style={{ width: '100%', accentColor: '#818cf8', cursor: 'pointer' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 8.5, color: 'rgba(255,255,255,0.4)', marginTop: 1 }}>
                      <span>0px (Clear)</span>
                      <span>14px (Standard)</span>
                      <span>30px (Heavy Frost)</span>
                    </div>
                  </div>

                  {/* 5. Surface Highlight & Reflection Toggle */}
                  <div style={{ marginBottom: 8, display: 'flex', gap: 6, alignItems: 'center' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'rgba(255,255,255,0.7)', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={glassHighlight}
                        onChange={(e) => {
                          setGlassHighlight(e.target.checked);
                          safeStorageSet({ glassHighlight: e.target.checked });
                        }}
                        style={{ accentColor: '#818cf8' }}
                      />
                      ✨ Surface Highlight & Reflection
                    </label>
                  </div>

                  {/* 6. ✨ Realistic Glass Material Texture */}
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#fbcfe8' }}>
                        🪟 Realistic Glass Surface Texture
                      </span>
                      <button
                        className="suggestion-btn"
                        style={{
                          fontSize: 9.5,
                          padding: '2px 8px',
                          background: glassTexture.enabled ? 'rgba(236, 72, 153, 0.4)' : 'rgba(255,255,255,0.06)',
                          borderColor: glassTexture.enabled ? '#f472b6' : 'rgba(255,255,255,0.1)',
                          color: glassTexture.enabled ? '#fff' : '#94a3b8',
                          fontWeight: 700,
                        }}
                        onClick={() => {
                          const next = { ...glassTexture, enabled: !glassTexture.enabled };
                          setGlassTexture(next);
                          safeStorageSet({ glassTexture: next });
                        }}
                      >
                        {glassTexture.enabled ? 'Texture: ON' : 'Texture: OFF'}
                      </button>
                    </div>

                    {glassTexture.enabled && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {/* Material Texture Type */}
                        <div>
                          <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                            Glass Surface Finish:
                          </div>
                          <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                            {[
                              { id: 'frosted', label: '🧊 Frosted Glass' },
                              { id: 'fine_frost', label: '✨ Fine Frost' },
                              { id: 'micro_grain', label: '🔬 Micro Glass Grain' },
                              { id: 'soft_glass', label: '🌊 Soft Glass' },
                              { id: 'etched', label: '📜 Etched Glass' },
                              { id: 'clear', label: '💎 Clear Glass (None)' },
                            ].map((t) => (
                              <button
                                key={t.id}
                                className="suggestion-btn"
                                style={{
                                  fontSize: 9.5,
                                  padding: '2px 5px',
                                  background: glassTexture.type === t.id ? 'rgba(236, 72, 153, 0.4)' : 'rgba(255,255,255,0.06)',
                                  borderColor: glassTexture.type === t.id ? '#f472b6' : 'rgba(255,255,255,0.1)',
                                  color: glassTexture.type === t.id ? '#fff' : '#94a3b8',
                                }}
                                onClick={() => {
                                  const next = { ...glassTexture, type: t.id as any };
                                  setGlassTexture(next);
                                  safeStorageSet({ glassTexture: next });
                                }}
                              >
                                {t.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Texture Intensity */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                            <span>Texture Intensity:</span>
                            <span style={{ color: '#f472b6', fontWeight: 700 }}>{Math.round(glassTexture.intensity * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min="0.02"
                            max="0.80"
                            step="0.02"
                            value={glassTexture.intensity}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              const next = { ...glassTexture, intensity: val };
                              setGlassTexture(next);
                              safeStorageSet({ glassTexture: next });
                            }}
                            style={{ width: '100%', accentColor: '#ec4899', cursor: 'pointer' }}
                          />
                        </div>

                        {/* Texture Scale */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                            <span>Texture Scale:</span>
                            <span style={{ color: '#f472b6', fontWeight: 700 }}>{glassTexture.scale.toFixed(1)}x</span>
                          </div>
                          <input
                            type="range"
                            min="0.4"
                            max="2.5"
                            step="0.1"
                            value={glassTexture.scale}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              const next = { ...glassTexture, scale: val };
                              setGlassTexture(next);
                              safeStorageSet({ glassTexture: next });
                            }}
                            style={{ width: '100%', accentColor: '#ec4899', cursor: 'pointer' }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Ghost Mode & Borderless Toggles */}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                    <button
                      className="suggestion-btn"
                      style={{
                        flex: 1,
                        fontSize: 9.5,
                        padding: '4px 6px',
                        background: ghostMode ? 'rgba(99, 102, 241, 0.4)' : 'rgba(255,255,255,0.06)',
                        borderColor: ghostMode ? '#818cf8' : 'rgba(255,255,255,0.1)',
                        color: ghostMode ? '#fff' : '#94a3b8',
                      }}
                      onClick={() => {
                        const next = !ghostMode;
                        setGhostMode(next);
                        safeStorageSet({ ghostMode: next });
                      }}
                    >
                      {ghostMode ? '✓ 👻 Ghost Hover Mode: ON' : '👻 Ghost Hover Mode: OFF'}
                    </button>
                    <button
                      className="suggestion-btn"
                      style={{
                        flex: 1,
                        fontSize: 9.5,
                        padding: '4px 6px',
                        background: borderless ? 'rgba(99, 102, 241, 0.4)' : 'rgba(255,255,255,0.06)',
                        borderColor: borderless ? '#818cf8' : 'rgba(255,255,255,0.1)',
                        color: borderless ? '#fff' : '#94a3b8',
                      }}
                      onClick={() => {
                        const next = !borderless;
                        setBorderless(next);
                        safeStorageSet({ borderless: next });
                      }}
                    >
                      {borderless ? '✓ 🔲 Borderless HUD: ON' : '🔲 Borderless HUD: OFF'}
                    </button>
                  </div>
                </div>

                  <div>
                  <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                    🌐 Suggestion Language
                  </div>
                  <select
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 6,
                      background: 'rgba(20, 20, 35, 0.9)',
                      border: '1px solid rgba(255,255,255,0.15)',
                      color: '#fff',
                      fontSize: 11,
                      outline: 'none',
                    }}
                    value={languageInput}
                    onChange={(e) => setLanguageInput(e.target.value)}
                  >
                    <option value="Hinglish">🇮🇳 Hinglish (Hindi + English)</option>
                    <option value="English">English</option>
                    <option value="Hindi">हिंदी (Hindi Script)</option>
                    <option value="Spanish">Español (Spanish)</option>
                    <option value="French">Français (French)</option>
                    <option value="Arabic">العربية (Arabic)</option>
                  </select>
                </div>

                <div>
                  <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                    🎯 Active AI Engine
                  </div>
                  <select
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 6,
                      background: 'rgba(20, 20, 35, 0.9)',
                      border: '1px solid rgba(255,255,255,0.15)',
                      color: '#fff',
                      fontSize: 11,
                      outline: 'none',
                    }}
                    value={activeAiProvider}
                    onChange={(e) => setActiveAiProvider(e.target.value as 'gemini' | 'groq')}
                  >
                    <option value="groq">Groq AI (Llama 3.3 / Fast Inference - Recommended)</option>
                    <option value="gemini">Google Gemini Flash (Backup)</option>
                  </select>
                </div>

                <div>
                  <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                    ⚡ Groq API Key
                  </div>
                  <input
                    type="password"
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 6,
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.15)',
                      color: '#fff',
                      fontSize: 11,
                      outline: 'none',
                    }}
                    placeholder="gsk_..."
                    value={groqKeyInput}
                    onChange={(e) => setGroqKeyInput(e.target.value)}
                  />
                </div>

                <div>
                  <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                    ⚡ Groq Model Selection
                  </div>
                  <select
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 6,
                      background: 'rgba(20, 20, 35, 0.9)',
                      border: '1px solid rgba(255,255,255,0.15)',
                      color: '#fff',
                      fontSize: 11,
                      outline: 'none',
                    }}
                    value={groqModelInput}
                    onChange={(e) => setGroqModelInput(e.target.value)}
                  >
                    <option value="llama-3.3-70b-versatile">Llama 3.3 70B Versatile (Recommended)</option>
                    <option value="llama-3.1-8b-instant">Llama 3.1 8B Instant (Ultra-Fast)</option>
                    <option value="llama-3.2-3b-preview">Llama 3.2 3B Preview (Lightweight)</option>
                    <option value="llama-3.2-1b-preview">Llama 3.2 1B Preview (Ultra-Lightweight)</option>
                  </select>
                </div>

                <div>
                  <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                    ⭐ Google Gemini API Key
                  </div>
                  <input
                    type="password"
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 6,
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.15)',
                      color: '#fff',
                      fontSize: 11,
                      outline: 'none',
                    }}
                    placeholder="Paste Gemini Key (AQ... or AIza...)"
                    value={geminiKeyInput}
                    onChange={(e) => setGeminiKeyInput(e.target.value)}
                  />
                </div>

                <div>
                  <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                    🎙️ Deepgram API Key (Speech STT)
                  </div>
                  <input
                    type="password"
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 6,
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.15)',
                      color: '#fff',
                      fontSize: 11,
                      outline: 'none',
                    }}
                    placeholder="Paste Deepgram API Key"
                    value={dgKeyInput}
                    onChange={(e) => setDgKeyInput(e.target.value)}
                  />
                </div>

                <button
                  className="wingman-start-btn"
                  style={{ marginTop: 4, padding: 8 }}
                  onClick={saveKeysAndConnect}
                >
                  {keySavedMessage ? keySavedMessage : 'Save & Connect'}
                </button>
              </div>
            </div>
          )}

          {/* Idle / Start screen */}
          {!showAutomation && !showHistory && !showSettings && assistantStatus === 'idle' && (
            <div className="wingman-start-screen">
              <div className="wingman-start-title">
                Real-time conversation assistant & speech suggestions.
              </div>
              <button className="wingman-start-btn" onClick={() => handleStart()}>
                Start Assistant
              </button>
            </div>
          )}

          {/* Initializing screen */}
          {!showAutomation && !showHistory && !showSettings && isInitializing && (
            <div className="wingman-body">
              <div className="wingman-start-title">Initializing audio & AI...</div>
              <div className="wingman-init-steps">
                {initSteps.map((step) => (
                  <div key={step.id} className={`init-step ${step.status}`}>
                    <span>
                      {step.status === 'done' ? '✓'
                        : step.status === 'error' ? '✗'
                        : step.status === 'in-progress' ? '◌'
                        : '○'}
                    </span>
                    <span>{step.label}</span>
                    {step.status === 'in-progress' && <span>...</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

{/* Running screen */}
          {!showAutomation &&
            !showHistory &&
            !showSettings &&
            (assistantStatus === 'ready' ||
              assistantStatus === 'listening' ||
              assistantStatus === 'understanding' ||
              assistantStatus === 'thinking') && (
              <>
                <div className="wingman-body">
                  {/* Live transcript display with explicit speaker identification */}
                  {(currentSpeakerName || remoteTranscript || localTranscript) && (
                    <div className="wingman-speaker">
                      <div className="visualizer">
                        <div className="visualizer-bar"></div>
                        <div className="visualizer-bar"></div>
                        <div className="visualizer-bar"></div>
                      </div>
                      <div className="wingman-speaker-content">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                          <span
                            style={{
                              background: 'rgba(255, 255, 255, 0.08)',
                              border: '1px solid rgba(255, 255, 255, 0.18)',
                              boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
                              color: '#f8fafc',
                              padding: '2px 8px',
                              borderRadius: 6,
                              fontSize: 11,
                              fontWeight: 800,
                              letterSpacing: '0.4px',
                            }}
                          >
                            👤 {currentSpeakerName ? `Speaker: ${currentSpeakerName}` : (localTranscript ? `Speaker: ${userName || 'You'} (You)` : 'Speaker: Zara')}
                          </span>
                        </div>
                        <div className="wingman-speaker-text" style={{ fontSize: 13, color: '#f8fafc', lineHeight: 1.4 }}>
                          {remoteTranscript || localTranscript || 'Listening to conversation...'}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="wingman-divider" />

                  {/* AI processing indicator */}
                  {isAiProcessing && (
                    <div className="ai-processing">
                      <div className="ai-spinner" />
                      <span>Generating suggestions...</span>
                    </div>
                  )}

                  {/* Suggestions cards */}
                  {suggestion && (
                    <>
                      <div className="suggestions-grid">
                        <SuggestionCard icon="💬" label="Natural Reply" text={suggestion.reply} />
                      <SuggestionCard icon="❓" label="Follow-up Question" text={suggestion.followUp} />
                      <SuggestionCard icon="✨" label="Smart Phrase" text={suggestion.smartPhrase} />

                      </div>

                      {/* English Coach Correction */}
                      {suggestion.englishCorrection && englishCoachMode && (
                        <div className="suggestion-card">
                          <div className="suggestion-label">
                            <span>📚</span>
                            <span>English Coach</span>
                          </div>
                          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)', marginBottom: 2 }}>
                            You said:
                          </div>
                          <div
                            className="suggestion-text"
                            style={{
                              borderColor: 'rgba(239, 68, 68, 0.2)',
                              background: 'rgba(239, 68, 68, 0.06)',
                            }}
                          >
                            {suggestion.englishCorrection.original}
                          </div>
                          <div
                            style={{
                              fontSize: 11,
                              color: 'rgba(255,255,255,0.45)',
                              marginBottom: 2,
                              marginTop: 6,
                            }}
                          >
                            Better:
                          </div>
                          <div className="suggestion-text">
                            {suggestion.englishCorrection.corrected}
                          </div>
                          <div
                            style={{
                              fontSize: 11,
                              color: 'rgba(255,255,255,0.45)',
                              marginBottom: 2,
                              marginTop: 6,
                            }}
                          >
                            Natural:
                          </div>
                          <div
                            className="suggestion-text"
                            style={{
                              borderColor: 'rgba(74, 222, 128, 0.2)',
                              background: 'rgba(74, 222, 128, 0.05)',
                            }}
                          >
                            {suggestion.englishCorrection.natural}
                          </div>
                        </div>
                      )}

                      <div className="suggestion-actions" style={{ display: 'flex', gap: 6 }}>
                        <button className="suggestion-btn" onClick={handleRegenerate}>
                          ↻ Regenerate
                        </button>
                        <button
                          className="suggestion-btn"
                          onClick={togglePin}
                          style={{ color: isPinned ? '#60a5fa' : '#94a3b8' }}
                        >
                          {isPinned ? '📌 Pinned (Click to Unpin)' : '📍 Pin this suggestion'}
                        </button>
                      </div>
                    </>
                  )}

                  {!suggestion && !isAiProcessing && (
                    <div className="wingman-start-title">
                      {statusMessage || 'Listening... Speak or let others speak'}
                    </div>
                  )}
                </div>
              </>
            )}

          {/* Error screen */}
          {!showAutomation && !showHistory && !showSettings && assistantStatus === 'error' && (
            <>
              <div className="wingman-error">⚠ {statusMessage}</div>
              <div className="wingman-start-screen" style={{ paddingTop: 10 }}>
                {isKeyError ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, textAlign: 'left' }}>
                    <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)' }}>
                      Enter your API Keys below:
                    </div>
                    <input
                      type="password"
                      style={{
                        width: '100%',
                        padding: '6px 8px',
                        borderRadius: 6,
                        background: 'rgba(255,255,255,0.08)',
                        border: '1px solid rgba(255,255,255,0.15)',
                        color: '#fff',
                        fontSize: 11,
                        outline: 'none',
                      }}
                      placeholder="Paste Groq Key (gsk_...)"
                      value={groqKeyInput}
                      onChange={(e) => setGroqKeyInput(e.target.value)}
                    />
                    <input
                      type="password"
                      style={{
                        width: '100%',
                        padding: '6px 8px',
                        borderRadius: 6,
                        background: 'rgba(255,255,255,0.08)',
                        border: '1px solid rgba(255,255,255,0.15)',
                        color: '#fff',
                        fontSize: 11,
                        outline: 'none',
                      }}
                      placeholder="Paste Deepgram API Key"
                      value={dgKeyInput}
                      onChange={(e) => setDgKeyInput(e.target.value)}
                    />
                    <button
                      className="wingman-start-btn"
                      style={{ marginTop: 6 }}
                      onClick={saveKeysAndConnect}
                    >
                      {keySavedMessage ? keySavedMessage : 'Save & Retry Connection'}
                    </button>
                  </div>
                ) : (
                  <button className="wingman-start-btn" onClick={() => handleStart()}>
                    Retry Connection
                  </button>
                )}
              </div>
            </>
          )}

          {/* Footer status bar with corner resize grip indicator */}
          {!showAutomation && !showHistory && !showSettings && assistantStatus !== 'idle' && (
            <div className="wingman-footer">
              <StatusItem label="Mic" icon="🎤" status={isPaused ? 'inactive' : micStatus} />
              <StatusItem label="Tab" icon="🔊" status={isPaused ? 'inactive' : tabAudioStatus} />
              <StatusItem
                label={isPaused ? 'Paused' : isPinned ? 'Pinned' : isAiProcessing ? 'Thinking' : 'AI Ready'}
                icon={isPaused ? '⏸' : isPinned ? '📌' : '🤖'}
                status={isPaused ? 'inactive' : deepgramLocalStatus}
              />
              <span className="wingman-resize-corner" title="Drag corner to resize window">⤡</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
