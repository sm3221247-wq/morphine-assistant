import type { AISuggestion, AISuggestionRequest } from '../../../shared/types/aiResponse';

export async function fetchGroqSuggestionInPage(
  latestMessage: string,
  groqApiKey: string,
  preferences?: { language?: string; style?: string; englishCoachMode?: boolean },
  conversationHistory?: Array<{ speakerName?: string; role: string; content: string }>,
  signal?: AbortSignal,
): Promise<AISuggestion> {
  const cleanKey = groqApiKey.trim().replace(/^["']|["']$/g, '');
  if (!cleanKey || cleanKey.length < 5) {
    throw new Error('Groq API Key is missing. Please click ⚙ in the widget and enter your Groq API Key.');
  }

  const style = preferences?.style || 'Friendly';
  const lang = preferences?.language || 'English';
  const isCoach = preferences?.englishCoachMode ?? false;

  const systemPrompt = `You are a real-time speech wingman helping someone in a live voice conversation on Free4Talk.
Generate 1 short natural human reply to say (1-2 sentences), 1 friendly follow-up question, and 1 short punchy reaction phrase.
Tone: ${style}. Language: ${lang}.

${isCoach ? 'If the user made a grammar mistake in their spoken message, include an "englishCorrection" object with original, corrected, and natural.' : ''}

You MUST return ONLY valid JSON:
{
  "reply": "natural reply",
  "followUp": "follow up question",
  "smartPhrase": "punchy phrase",
  "topic": "topic name",
  "confidence": 0.95
}`;

  const turns = (conversationHistory || [])
    .slice(-6)
    .map((t) => `${t.speakerName || (t.role === 'user' ? 'Me' : 'Other')}: ${t.content}`)
    .join('\n');

  const userPrompt = `Dialogue so far:\n${turns || 'None'}\n\nLast spoken text to reply to:\n"${latestMessage}"`;

  const models = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
  let lastErr: Error | null = null;

  for (const model of models) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cleanKey}`,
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

      if (!res.ok) {
        const txt = await res.text();
        let errMsg = `Groq API Error (${res.status})`;
        try {
          const parsed = JSON.parse(txt);
          if (parsed.error?.message) errMsg = parsed.error.message;
        } catch {}
        throw new Error(errMsg);
      }

      const json = await res.json();
      const rawContent = json.choices?.[0]?.message?.content;
      if (!rawContent) throw new Error('Empty response from Groq');

      const parsed = JSON.parse(rawContent);

      return {
        requestId: `inpage-${Date.now()}`,
        reply: parsed.reply || 'Sounds good!',
        followUp: parsed.followUp || 'What do you think?',
        smartPhrase: parsed.smartPhrase || "That's cool!",
        topic: parsed.topic || 'General',
        confidence: parsed.confidence || 0.95,
        englishCorrection: parsed.englishCorrection,
      };
    } catch (err: any) {
      lastErr = err;
      if (signal?.aborted) throw err;
      console.warn(`[Wingman InPage AI] Model ${model} error:`, err.message);
    }
  }

  throw lastErr || new Error('Failed to connect to Groq API');
}
