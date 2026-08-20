import { EVENTS, createMessage } from '../shared/events';
import type { AISuggestion, AISuggestionRequest } from '../../shared/types/aiResponse';
import type { ConversationTurn, UserPreferences, Speaker } from '../../shared/types/conversation';
import { DEFAULT_PREFERENCES } from '../../shared/types/conversation';
import { AI_DEBOUNCE_MS } from '../shared/constants';
import type { ConversationEngine } from './conversationEngine';

interface StoredPreferences {
  userPreferences?: UserPreferences;
  activeAiProvider?: 'gemini' | 'groq';
  groqApiKey?: string;
  geminiApiKey?: string;
  groqModel?: string;
  language?: string;
  apiKeys?: {
    groqApiKey?: string;
    geminiApiKey?: string;
    deepgramApiKey?: string;
  };
}

export class AIClient {
  private engine?: ConversationEngine;
  private isProcessing: boolean = false;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private currentController: AbortController | null = null;
  private activeTabId: number | null = null;
  private currentSpeaker: Speaker | null = null;
  private cachedGroqKey: string = '';
  private cachedGeminiKey: string = '';
  private cachedGroqModel: string = 'llama-3.3-70b-versatile';
  private cachedProvider: 'gemini' | 'groq' = 'groq';

  constructor(engine?: ConversationEngine) {
    this.engine = engine;
  }

  setActiveTab(tabId: number): void {
    this.activeTabId = tabId;
  }

  setCurrentSpeaker(speaker: Speaker | null): void {
    this.currentSpeaker = speaker;
  }

  setGroqApiKey(key: string): void {
    if (key) this.cachedGroqKey = key;
  }

  setGeminiApiKey(key: string): void {
    if (key) this.cachedGeminiKey = key;
  }

  setGroqModel(model: string): void {
    if (model) this.cachedGroqModel = model;
  }

  setActiveProvider(provider: 'gemini' | 'groq'): void {
    if (provider) this.cachedProvider = provider;
  }

  cancelCurrent(): void {
    if (this.currentController) {
      this.currentController.abort();
      this.currentController = null;
    }
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.isProcessing = false;
  }

  triggerSuggestion(force = false): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    if (force) {
      this.executeAIGeneration();
      return;
    }

    this.debounceTimer = setTimeout(() => {
      this.executeAIGeneration();
    }, AI_DEBOUNCE_MS);
  }

  private async executeAIGeneration(): Promise<void> {
    const turns = this.engine ? this.engine.getContext() : [];
    if (turns.length === 0) {
      console.log('[Wingman AI] No conversation context available yet');
      return;
    }

    const latestTurn = turns[turns.length - 1];
    const latestMessage = latestTurn?.content || '';

    if (!latestMessage || latestMessage.trim().length === 0) {
      return;
    }

    if (this.isProcessing && this.currentController) {
      this.currentController.abort();
      this.currentController = null;
    }

    const controller = new AbortController();
    this.currentController = controller;
    this.isProcessing = true;

    this.broadcast(EVENTS.AI_REQUEST_STARTED);

    try {
      const stored = await this.loadPreferences();
      const prefs = stored.userPreferences ?? DEFAULT_PREFERENCES;
      const effectiveLang = stored.language || prefs.language || 'Hinglish';

      const conversationHistory = turns.map((t: any) => ({
        role: ((t.speaker?.isLocal ?? (t.role === 'user')) ? 'user' : 'other') as 'user' | 'other',
        content: (t.transcript?.text || t.content || '') as string,
        speakerName: (t.speaker?.name || t.speakerName || (t.role === 'user' ? 'You' : 'Speaker')) as string,
      }));

      const req: AISuggestionRequest = {
        conversation: conversationHistory.slice(-8),
        currentSpeaker: this.currentSpeaker || undefined,
        userPreferences: {
          language: effectiveLang,
          style: prefs.style ?? 'Friendly',
          replyLength: prefs.replyLength ?? 'Short',
          englishCoachMode: prefs.englishCoachMode ?? false,
        },
        latestMessage,
      };

      const geminiKey = (
        this.cachedGeminiKey ||
        stored.geminiApiKey ||
        stored.apiKeys?.geminiApiKey ||
        ''
      ).trim();

      const groqKey = (
        this.cachedGroqKey ||
        stored.groqApiKey ||
        stored.apiKeys?.groqApiKey ||
        ''
      ).trim();

      let selectedGroqModel = (
        stored.groqModel ||
        this.cachedGroqModel ||
        'llama-3.3-70b-versatile'
      ).trim();

      // Automatically migrate any decommissioned model to llama-3.3-70b-versatile
      if (
        selectedGroqModel.includes('deepseek') ||
        selectedGroqModel.includes('gemma') ||
        selectedGroqModel.includes('mixtral') ||
        selectedGroqModel.includes('llama3-8b') ||
        selectedGroqModel.includes('llama3-70b')
      ) {
        selectedGroqModel = 'llama-3.3-70b-versatile';
      }

      const preferredProvider = (
        stored.activeAiProvider ||
        this.cachedProvider ||
        (groqKey ? 'groq' : 'gemini')
      );

      console.log(`[Wingman AI] Generating suggestion using ${preferredProvider} (${effectiveLang}) model: ${selectedGroqModel} for:`, latestMessage);

      let suggestion: AISuggestion | null = null;
      let primaryError: any = null;

      // 1. Try preferred provider first
      if (preferredProvider === 'groq' && groqKey) {
        try {
          suggestion = await this.callGroqDirectly(req, groqKey, selectedGroqModel, controller.signal);
        } catch (err: any) {
          primaryError = err;
          console.warn('[Wingman AI] Groq attempt failed, trying Gemini fallback:', err.message);
          if (geminiKey) {
            try {
              suggestion = await this.callGeminiDirectly(req, geminiKey, controller.signal);
            } catch {}
          }
        }
      } else if (geminiKey) {
        try {
          suggestion = await this.callGeminiDirectly(req, geminiKey, controller.signal);
        } catch (err: any) {
          primaryError = err;
          console.warn('[Wingman AI] Gemini attempt failed, trying Groq fallback:', err.message);
          if (groqKey) {
            try {
              suggestion = await this.callGroqDirectly(req, groqKey, selectedGroqModel, controller.signal);
            } catch {}
          }
        }
      } else if (groqKey) {
        suggestion = await this.callGroqDirectly(req, groqKey, selectedGroqModel, controller.signal);
      }

      if (!suggestion) {
        throw primaryError || new Error('Failed to generate suggestions. Please check your API keys.');
      }

      console.log('[Wingman AI] Suggestion generated:', suggestion);
      this.broadcast(EVENTS.AI_RESPONSE_RECEIVED, suggestion);
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        console.log('[Wingman AI] Request cancelled');
        return;
      }
      console.error('[Wingman AI] Request error:', err);
      const displayMsg = err instanceof Error ? err.message : 'Failed to generate suggestions.';
      this.broadcast(EVENTS.AI_ERROR, { message: displayMsg });
    } finally {
      this.isProcessing = false;
      if (this.currentController === controller) {
        this.currentController = null;
      }
    }
  }

  private buildPrompts(req: AISuggestionRequest): { systemPrompt: string; userPrompt: string } {
    const style = req.userPreferences.style || 'Friendly';
    const lang = req.userPreferences.language || 'Hinglish';
    const isCoach = req.userPreferences.englishCoachMode;
    const isHinglish = lang.toLowerCase().includes('hinglish');

    let langInstruction = `Language: ${lang}.`;
    if (isHinglish) {
      langInstruction = `Language: HINGLISH (Natural conversational Hindi written in English/Latin letters, e.g. "Haan bilkul sahi bol rahe ho!", "Waise aap kidhar rehte ho?", "Arre waah, zabardast!"). All replies, follow-ups, and smartPhrases MUST be in natural everyday spoken Hinglish.`;
    }

    const systemPrompt = `You are a real-time speech wingman helping users chat live in voice rooms.
Return ONLY a valid JSON object with:
1) "reply": 1-2 conversational sentences to say back.
2) "followUp": 1 curious question to keep the chat going.
3) "smartPhrase": 1 short punchy reaction phrase.
4) "topic": Topic name.
5) "confidence": Number between 0.8 and 1.0.

Style: ${style}.
${langInstruction}
${isCoach ? 'Include "englishCorrection": {"original":"...","corrected":"...","natural":"..."} if grammar needs fix.' : ''}

Schema:
{
  "reply": "...",
  "followUp": "...",
  "smartPhrase": "...",
  "topic": "...",
  "confidence": 0.95
}`;

    const turns = req.conversation
      .slice(-6)
      .map((t) => `${t.speakerName || (t.role === 'user' ? 'Me' : 'Other')}: ${t.content}`)
      .join('\n');

    const userPrompt = `${systemPrompt}\n\nRecent Dialogue:\n${turns}\n\nLast spoken message to respond to:\n"${req.latestMessage}"`;

    return { systemPrompt, userPrompt };
  }

  private async callGeminiDirectly(
    req: AISuggestionRequest,
    apiKey: string,
    signal: AbortSignal,
  ): Promise<AISuggestion> {
    const { userPrompt } = this.buildPrompts(req);
    const models = [
      'gemini-2.5-flash',
      'gemini-flash-latest',
      'gemini-3-flash-preview',
      'gemini-3.1-flash-lite-preview',
    ];
    let lastError: any = null;

    for (const model of models) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey.trim()}`;

        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: userPrompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.6,
              maxOutputTokens: 300,
            },
          }),
          signal,
        });

        if (!response.ok) {
          const errText = await response.text();
          let msg = `Gemini API Error (${response.status})`;
          try {
            const parsedErr = JSON.parse(errText);
            if (parsedErr.error?.message) msg = parsedErr.error.message;
          } catch {}
          throw new Error(msg);
        }

        const data = await response.json();
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) throw new Error('Empty response from Gemini');

        const parsed = JSON.parse(rawText);

        return {
          requestId: `gemini-${Date.now()}`,
          reply: parsed.reply || 'Sounds great!',
          followUp: parsed.followUp || 'What are your thoughts on that?',
          smartPhrase: parsed.smartPhrase || "That's awesome!",
          topic: parsed.topic || 'Conversation',
          confidence: parsed.confidence || 0.95,
          englishCorrection: parsed.englishCorrection,
        };
      } catch (err: any) {
        lastError = err;
        if (signal.aborted) throw err;
        console.warn(`[Wingman AI] Gemini model ${model} notice:`, err.message);
      }
    }

    throw lastError || new Error('Failed to connect to Gemini API');
  }

  private async callGroqDirectly(
    req: AISuggestionRequest,
    apiKey: string,
    primaryModel: string,
    signal: AbortSignal,
  ): Promise<AISuggestion> {
    const { systemPrompt, userPrompt } = this.buildPrompts(req);
    // Active permanent models on Groq
    const fallbackList = [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'llama-3.2-3b-preview',
      'llama-3.2-1b-preview',
    ];
    const models = [primaryModel, ...fallbackList.filter((m) => m !== primaryModel)];
    let lastError: any = null;

    for (const model of models) {
      // Skip known decommissioned models
      if (
        model.includes('deepseek') ||
        model.includes('gemma') ||
        model.includes('mixtral') ||
        model.includes('llama3-8b') ||
        model.includes('llama3-70b')
      ) {
        continue;
      }

      try {
        console.log('[Wingman AI] Calling active Groq model:', model);
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey.trim()}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            response_format: { type: 'json_object' },
            temperature: 0.6,
            max_tokens: 300,
          }),
          signal,
        });

        if (!response.ok) {
          const errText = await response.text();
          let msg = `Groq API Error (${response.status})`;
          try {
            const parsedErr = JSON.parse(errText);
            if (parsedErr.error?.message) msg = parsedErr.error.message;
          } catch {
            if (errText.includes('Access denied')) {
              msg = 'Access denied. Please check your network settings.';
            }
          }
          throw new Error(msg);
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;
        if (!content) throw new Error('Empty response from Groq');

        const parsed = JSON.parse(content);

        return {
          requestId: `groq-${Date.now()}`,
          reply: parsed.reply || 'Sounds good!',
          followUp: parsed.followUp || 'What do you think?',
          smartPhrase: parsed.smartPhrase || "That's awesome!",
          topic: parsed.topic || 'Conversation',
          confidence: parsed.confidence || 0.95,
          englishCorrection: parsed.englishCorrection,
        };
      } catch (err: any) {
        lastError = err;
        if (signal.aborted) throw err;
        console.warn(`[Wingman AI] Groq model ${model} notice:`, err.message);
      }
    }

    throw lastError || new Error('Failed to connect to Groq API');
  }

  private loadPreferences(): Promise<StoredPreferences> {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get(
          ['userPreferences', 'activeAiProvider', 'groqApiKey', 'geminiApiKey', 'groqModel', 'language', 'apiKeys'],
          (result) => {
            resolve(result as StoredPreferences);
          },
        );
      } catch {
        resolve({});
      }
    });
  }

  private broadcast(event: string, payload?: unknown): void {
    if (this.activeTabId) {
      chrome.tabs.sendMessage(this.activeTabId, createMessage(event as any, payload)).catch(() => {});
      return;
    }

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) {
        chrome.tabs.sendMessage(tabs[0].id, createMessage(event as any, payload)).catch(() => {});
      }
    });
  }
}
