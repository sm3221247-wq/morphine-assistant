import React, { useState, useEffect } from 'react';
import './popup.css';

export interface UserPreferences {
  theme: string;
  autoHide: boolean;
  groqModel: string;
  style: string;
  replyLength: string;
  englishCoachMode: boolean;
  language: string;
}

export interface ApiKeys {
  activeAiProvider: 'gemini' | 'groq';
  geminiApiKey: string;
  groqApiKey: string;
  groqModel: string;
  deepgramApiKey: string;
  userName: string;
  language: string;
  opacity: number;
}

export const Popup: React.FC = () => {
  const [prefs, setPrefs] = useState<UserPreferences>({
    theme: 'Dark Glass',
    autoHide: false,
    groqModel: 'llama-3.3-70b-versatile',
    style: 'Friendly',
    replyLength: 'Medium',
    englishCoachMode: false,
    language: 'Hinglish',
  });

  const [apiKeys, setApiKeys] = useState<ApiKeys>({
    activeAiProvider: 'groq',
    geminiApiKey: '',
    groqApiKey: '',
    groqModel: 'llama-3.3-70b-versatile',
    deepgramApiKey: '',
    userName: '',
    language: 'Hinglish',
    opacity: 0.85,
  });

  const [glassTransparency, setGlassTransparency] = useState(0.80);
  const [glassTintColor, setGlassTintColor] = useState('#0d101c');
  const [glassTintStrength, setGlassTintStrength] = useState(0.30);
  const [glassBlur, setGlassBlur] = useState(14);
  const [glassTexture, setGlassTexture] = useState<{
    enabled: boolean;
    type: 'clear' | 'frosted' | 'fine_frost' | 'micro_grain' | 'soft_glass' | 'etched';
    intensity: number;
    scale: number;
  }>({
    enabled: true,
    type: 'frosted',
    intensity: 0.25,
    scale: 1.0,
  });

  const [activeTab, setActiveTab] = useState<'keys' | 'appearance' | 'preferences'>('keys');
  const [showKeys, setShowKeys] = useState(false);
  const [saved, setSaved] = useState(false);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [currentTabIsF4T, setCurrentTabIsF4T] = useState(false);

  useEffect(() => {
    chrome.storage?.local?.get(
      [
        'preferences',
        'activeAiProvider',
        'geminiApiKey',
        'groqApiKey',
        'groqModel',
        'deepgramApiKey',
        'userName',
        'language',
        'widgetOpacity',
        'apiKeys',
        'glassTransparency',
        'glassTintColor',
        'glassTintStrength',
        'glassBlur',
        'glassTexture',
      ],
      (res) => {
        if (res?.preferences) {
          setPrefs((p) => ({ ...p, ...res.preferences }));
        }
        const loadedProvider = (res?.activeAiProvider || (res?.groqApiKey ? 'groq' : 'gemini')) as 'gemini' | 'groq';
        const loadedGemini = (
          res?.geminiApiKey ||
          res?.apiKeys?.geminiApiKey ||
          ''
        ).trim();

        const loadedGroq = (res?.groqApiKey || res?.apiKeys?.groqApiKey || '').trim();
        const loadedGroqModel = (res?.groqModel || 'llama-3.3-70b-versatile').trim();
        const loadedDg = (res?.deepgramApiKey || res?.apiKeys?.deepgramApiKey || '').trim();
        const loadedName = (res?.userName || '').trim();
        const loadedLang = (res?.language || res?.preferences?.language || 'Hinglish').trim();
        const loadedOpacity = res?.widgetOpacity !== undefined ? res.widgetOpacity : 0.85;

        setApiKeys({
          activeAiProvider: loadedProvider,
          geminiApiKey: loadedGemini,
          groqApiKey: loadedGroq,
          groqModel: loadedGroqModel,
          deepgramApiKey: loadedDg,
          userName: loadedName,
          language: loadedLang,
          opacity: loadedOpacity,
        });

        if (res?.glassTransparency !== undefined) setGlassTransparency(res.glassTransparency);
        else if (res?.widgetOpacity !== undefined) setGlassTransparency(Math.max(0, 1 - res.widgetOpacity));
        if (res?.glassTintColor) setGlassTintColor(res.glassTintColor);
        if (res?.glassTintStrength !== undefined) setGlassTintStrength(res.glassTintStrength);
        if (res?.glassBlur !== undefined) setGlassBlur(res.glassBlur);
        if (res?.glassTexture) setGlassTexture(res.glassTexture);
      },
    );

    chrome.tabs?.query({ active: true, currentWindow: true }, (tabs) => {
      const url = tabs[0]?.url || '';
      if (url.includes('free4talk.com')) {
        setCurrentTabIsF4T(true);
      }
    });
  }, []);

  const updateKey = (key: keyof ApiKeys, val: any) => {
    const updated = { ...apiKeys, [key]: val };
    setApiKeys(updated);
  };

  const manualSaveKeys = () => {
    const cleanProvider = apiKeys.activeAiProvider;
    const cleanGemini = apiKeys.geminiApiKey.trim();
    const cleanGroq = apiKeys.groqApiKey.trim();
    const cleanGroqModel = apiKeys.groqModel.trim() || 'llama-3.3-70b-versatile';
    const cleanDg = apiKeys.deepgramApiKey.trim();
    const cleanName = apiKeys.userName.trim();
    const cleanLang = apiKeys.language.trim() || 'Hinglish';

    chrome.storage?.local?.set(
      {
        activeAiProvider: cleanProvider,
        geminiApiKey: cleanGemini,
        groqApiKey: cleanGroq,
        groqModel: cleanGroqModel,
        deepgramApiKey: cleanDg,
        userName: cleanName,
        language: cleanLang,
        apiKeys: {
          activeAiProvider: cleanProvider,
          geminiApiKey: cleanGemini,
          groqApiKey: cleanGroq,
          groqModel: cleanGroqModel,
          deepgramApiKey: cleanDg,
          userName: cleanName,
          language: cleanLang,
        },
      },
      () => {
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      },
    );
  };

  const savePreferences = (newPrefs: UserPreferences) => {
    setPrefs(newPrefs);
    chrome.storage?.local?.set({ preferences: newPrefs });
  };

  const handleLaunchInTab = () => {
    chrome.tabs?.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0];
      const tabId = activeTab?.id;
      const url = activeTab?.url || '';

      if (!tabId || !url.includes('free4talk.com')) {
        setActionStatus('⚠️ Please switch to a Free4Talk tab first');
        setTimeout(() => setActionStatus(null), 3000);
        return;
      }

      // 1. Try sending the show message directly
      chrome.tabs.sendMessage(
        tabId,
        { type: 'SHOW_WINGMAN_WIDGET', event: 'WINGMAN_FORCE_SHOW' },
        (res) => {
          if (chrome.runtime.lastError || !res) {
            // 2. Content script not yet injected or tab disconnected; inject programmatically!
            if (chrome.scripting?.executeScript) {
              chrome.scripting.executeScript(
                {
                  target: { tabId },
                  files: ['content/index.js'],
                },
                () => {
                  if (chrome.runtime.lastError) {
                    setActionStatus('⚠️ Please refresh Free4Talk tab (F5) once');
                  } else {
                    setTimeout(() => {
                      chrome.tabs.sendMessage(
                        tabId,
                        { type: 'SHOW_WINGMAN_WIDGET', event: 'WINGMAN_FORCE_SHOW' },
                        () => {
                          setActionStatus('✨ Morphine Assistant launched in room!');
                          setTimeout(() => setActionStatus(null), 3000);
                        }
                      );
                    }, 150);
                  }
                  setTimeout(() => setActionStatus(null), 3000);
                }
              );
            } else {
              setActionStatus('⚠️ Please refresh Free4Talk tab (F5)');
              setTimeout(() => setActionStatus(null), 3000);
            }
          } else {
            setActionStatus('✨ Morphine Assistant launched in room!');
            setTimeout(() => setActionStatus(null), 3000);
          }
        }
      );
    });
  };

  return (
    <div className="popup-container">
      {/* Header */}
      <div className="popup-header">
        <div className="logo-group">
          <div className="logo-icon">
            <svg width="20" height="20" viewBox="0 0 100 100" fill="none">
              <path d="M50 10 C30 10 15 25 15 45 C15 55 20 65 30 70 L30 85 C30 87 32 90 35 90 C38 90 40 87 40 85 L40 75 C43 76 46 76 50 76 C70 76 85 60 85 40 C85 20 70 10 50 10 Z" fill="#818cf8" />
              <path d="M35 40 C35 37 37 35 40 35 C43 35 45 37 45 40 C45 43 43 45 40 45 C37 45 35 43 35 40 Z" fill="#fff" />
              <path d="M55 40 C55 37 57 35 60 35 C63 35 65 37 65 40 C65 43 63 45 60 45 C57 45 55 43 55 40 Z" fill="#fff" />
              <path d="M42 55 Q50 62 58 55" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <div className="logo-title">Morphine Assistant</div>
            <div className="logo-subtitle">Free4Talk Real-Time AI Wingman</div>
          </div>
        </div>
        <div className="status-badge live">LIVE READY</div>
      </div>

      {/* Tabs */}
      <div className="tab-nav">
        <button
          className={`tab-btn ${activeTab === 'keys' ? 'active' : ''}`}
          onClick={() => setActiveTab('keys')}
        >
          🔑 Credentials
        </button>
        <button
          className={`tab-btn ${activeTab === 'appearance' ? 'active' : ''}`}
          onClick={() => setActiveTab('appearance')}
        >
          🪟 Glass Theme
        </button>
        <button
          className={`tab-btn ${activeTab === 'preferences' ? 'active' : ''}`}
          onClick={() => setActiveTab('preferences')}
        >
          ⚙️ Behavior
        </button>
      </div>

      {/* Action status message */}
      {actionStatus && (
        <div style={{ padding: '7px 12px', background: 'rgba(99, 102, 241, 0.2)', border: '1px solid rgba(129, 140, 248, 0.35)', borderRadius: 7, fontSize: 11, color: '#e0e7ff', textAlign: 'center' }}>
          {actionStatus}
        </div>
      )}

      {/* ─── TAB 1: API KEYS & CREDENTIALS ────────────────────────────── */}
      {activeTab === 'keys' && (
        <div className="tab-content">
          <div className="glass-section">
            <div className="section-header">
              <span>🎯 AI Suggestion Provider</span>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn-glass ${apiKeys.activeAiProvider === 'groq' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => updateKey('activeAiProvider', 'groq')}
              >
                ⚡ Groq (Fast / Recommended)
              </button>
              <button
                type="button"
                className={`btn-glass ${apiKeys.activeAiProvider === 'gemini' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => updateKey('activeAiProvider', 'gemini')}
              >
                💎 Google Gemini
              </button>
            </div>
          </div>

          <div className="glass-section">
            <div className="section-header">
              <span>🎙️ Voice Recognition (Deepgram)</span>
            </div>
            <div className="form-group">
              <label className="form-label">Deepgram API Key</label>
              <input
                type={showKeys ? 'text' : 'password'}
                className="form-input"
                placeholder="Paste Deepgram API Key (Token)"
                value={apiKeys.deepgramApiKey}
                onChange={(e) => updateKey('deepgramApiKey', e.target.value)}
              />
            </div>
          </div>

          <div className="glass-section">
            <div className="section-header">
              <span>{apiKeys.activeAiProvider === 'groq' ? '⚡ Groq Engine' : '💎 Gemini Engine'}</span>
            </div>
            {apiKeys.activeAiProvider === 'groq' ? (
              <>
                <div className="form-group">
                  <label className="form-label">Groq API Key</label>
                  <input
                    type={showKeys ? 'text' : 'password'}
                    className="form-input"
                    placeholder="gsk_..."
                    value={apiKeys.groqApiKey}
                    onChange={(e) => updateKey('groqApiKey', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Groq Model</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="llama-3.3-70b-versatile"
                    value={apiKeys.groqModel}
                    onChange={(e) => updateKey('groqModel', e.target.value)}
                  />
                </div>
              </>
            ) : (
              <div className="form-group">
                <label className="form-label">Gemini API Key</label>
                <input
                  type={showKeys ? 'text' : 'password'}
                  className="form-input"
                  placeholder="AIzaSy..."
                  value={apiKeys.geminiApiKey}
                  onChange={(e) => updateKey('geminiApiKey', e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="glass-section">
            <div className="form-group">
              <label className="form-label">Your Name in Free4Talk</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Sushmita"
                value={apiKeys.userName}
                onChange={(e) => updateKey('userName', e.target.value)}
              />
            </div>
            <div className="toggle-row" style={{ marginTop: 2 }}>
              <label className="toggle-label" style={{ cursor: 'pointer' }}>
                Show API keys
              </label>
              <input
                type="checkbox"
                className="toggle-input"
                checked={showKeys}
                onChange={(e) => setShowKeys(e.target.checked)}
              />
            </div>
          </div>

          <button className="btn-primary" onClick={manualSaveKeys}>
            {saved ? '✓ Saved & Applied!' : '💾 Save Credentials'}
          </button>
        </div>
      )}

      {/* ─── TAB 2: GLASS MATERIAL & APPEARANCE ───────────────────────── */}
      {activeTab === 'appearance' && (
        <div className="tab-content">
          <div className="glass-section">
            <div className="section-header">
              <span>👁 Background Transparency</span>
              <span style={{ color: '#818cf8', fontWeight: 700 }}>
                {glassTransparency >= 0.99 ? '100% Clear' : `${Math.round(glassTransparency * 100)}%`}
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
                chrome.storage?.local?.set({ glassTransparency: val, widgetOpacity: 1 - val });
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: 'rgba(255,255,255,0.4)' }}>
              <span>0% Solid</span>
              <span>50% Translucent</span>
              <span>100% Clear Float</span>
            </div>
          </div>

          <div className="glass-section">
            <div className="section-header">
              <span>🎨 Glass Tint Color</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ fontSize: 9.5, color: 'rgba(255,255,255,0.5)' }}>Custom:</span>
                <input
                  type="color"
                  value={glassTintColor}
                  onChange={(e) => {
                    setGlassTintColor(e.target.value);
                    chrome.storage?.local?.set({ glassTintColor: e.target.value });
                  }}
                  style={{ width: 22, height: 20, padding: 0, border: '1px solid rgba(255,255,255,0.2)', borderRadius: 4, cursor: 'pointer', background: 'transparent' }}
                  title="Choose custom glass color"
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
              ].map((t) => (
                <button
                  key={t.color}
                  className={`btn-glass ${glassTintColor.toLowerCase() === t.color.toLowerCase() ? 'active' : ''}`}
                  style={{ fontSize: 10, padding: '3px 6px' }}
                  onClick={() => {
                    setGlassTintColor(t.color);
                    chrome.storage?.local?.set({ glassTintColor: t.color });
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div style={{ marginTop: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
                <span>💧 Tint Strength:</span>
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
                  chrome.storage?.local?.set({ glassTintStrength: val });
                }}
              />
            </div>
          </div>

          <div className="glass-section">
            <div className="section-header">
              <span>🌫 Backdrop Blur & Frosting</span>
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
                chrome.storage?.local?.set({ glassBlur: val });
              }}
            />
          </div>

          <div className="glass-section">
            <div className="section-header">
              <span>🪟 Realistic Glass Texture</span>
              <button
                className={`btn-glass ${glassTexture.enabled ? 'active' : ''}`}
                style={{ fontSize: 9.5, padding: '2px 7px' }}
                onClick={() => {
                  const next = { ...glassTexture, enabled: !glassTexture.enabled };
                  setGlassTexture(next);
                  chrome.storage?.local?.set({ glassTexture: next });
                }}
              >
                {glassTexture.enabled ? 'Texture: ON' : 'Texture: OFF'}
              </button>
            </div>

            {glassTexture.enabled && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                <div className="form-group">
                  <label className="form-label">Surface Finish</label>
                  <select
                    className="form-select"
                    value={glassTexture.type}
                    onChange={(e) => {
                      const next = { ...glassTexture, type: e.target.value as any };
                      setGlassTexture(next);
                      chrome.storage?.local?.set({ glassTexture: next });
                    }}
                  >
                    <option value="frosted">🧊 Frosted Glass</option>
                    <option value="fine_frost">✨ Fine Frost</option>
                    <option value="micro_grain">🔬 Micro Glass Grain</option>
                    <option value="soft_glass">🌊 Soft Glass</option>
                    <option value="etched">📜 Etched Glass</option>
                    <option value="clear">💎 Clear Glass (None)</option>
                  </select>
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                    <label className="form-label">Intensity</label>
                    <span style={{ fontSize: 10, color: '#f472b6', fontWeight: 700 }}>
                      {Math.round(glassTexture.intensity * 100)}%
                    </span>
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
                      chrome.storage?.local?.set({ glassTexture: next });
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── TAB 3: BEHAVIOR & AI PREFERENCES ──────────────────────────── */}
      {activeTab === 'preferences' && (
        <div className="tab-content">
          <div className="glass-section">
            <div className="form-group">
              <label className="form-label">🌐 Suggestion Language</label>
              <select
                className="form-select"
                value={prefs.language || apiKeys.language}
                onChange={(e) => {
                  updateKey('language', e.target.value);
                  savePreferences({ ...prefs, language: e.target.value });
                }}
              >
                <option value="Hinglish">🇮🇳 Hinglish (Hindi + English)</option>
                <option value="English">English</option>
                <option value="Hindi">हिंदी (Hindi Script)</option>
                <option value="Spanish">Español (Spanish)</option>
                <option value="French">Français (French)</option>
                <option value="Arabic">العربية (Arabic)</option>
              </select>
            </div>
          </div>

          <div className="glass-section">
            <div className="form-group">
              <label className="form-label">Conversation Tone / Style</label>
              <select
                className="form-select"
                value={prefs.style}
                onChange={(e) => savePreferences({ ...prefs, style: e.target.value })}
              >
                <option value="Friendly">Friendly & Engaging</option>
                <option value="Casual">Casual & Chill</option>
                <option value="Confident">Confident & Direct</option>
                <option value="Funny">Funny & Witty</option>
                <option value="Professional">Professional & Polished</option>
              </select>
            </div>

            <div className="form-group" style={{ marginTop: 6 }}>
              <label className="form-label">Reply Length</label>
              <select
                className="form-select"
                value={prefs.replyLength}
                onChange={(e) => savePreferences({ ...prefs, replyLength: e.target.value })}
              >
                <option value="Short">Short (1-2 sentences)</option>
                <option value="Medium">Medium (2-3 sentences)</option>
                <option value="Long">Detailed (3-4 sentences)</option>
              </select>
            </div>
          </div>

          <div className="glass-section">
            <div className="toggle-row">
              <label className="toggle-label" htmlFor="english-coach">
                📚 English Coach Mode
              </label>
              <input
                id="english-coach"
                type="checkbox"
                className="toggle-input"
                checked={prefs.englishCoachMode}
                onChange={(e) => savePreferences({ ...prefs, englishCoachMode: e.target.checked })}
              />
            </div>
            <div className="toggle-row" style={{ marginTop: 4 }}>
              <label className="toggle-label" htmlFor="auto-hide">
                👻 Auto-hide when inactive
              </label>
              <input
                id="auto-hide"
                type="checkbox"
                className="toggle-input"
                checked={prefs.autoHide}
                onChange={(e) => savePreferences({ ...prefs, autoHide: e.target.checked })}
              />
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="popup-footer">
        {currentTabIsF4T ? (
          <button className="btn-launch" onClick={handleLaunchInTab}>
            🚀 Open Morphine Assistant in Room
          </button>
        ) : (
          <div style={{ textAlign: 'center', fontSize: 10.5, color: 'rgba(255, 255, 255, 0.45)', padding: '4px 0' }}>
            Navigate to a Free4Talk room to launch in-page assistant
          </div>
        )}
      </div>
    </div>
  );
};
