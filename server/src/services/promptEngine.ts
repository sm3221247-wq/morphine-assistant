import type { AISuggestionRequest } from '../../../shared/types/aiResponse.js';

type PromptConfig = AISuggestionRequest['userPreferences'];

const STYLE_INSTRUCTIONS: Record<string, string> = {
  Friendly: 'Be warm, approachable, and enthusiastic. Use natural conversational language.',
  Casual: 'Keep it relaxed and informal. Use contractions and everyday language.',
  Confident: 'Sound sure of yourself. Be direct and assertive without being rude.',
  Funny: 'Add light humor where appropriate. Keep it natural, not forced.',
  Professional: 'Be polished and articulate. Maintain a respectful, professional tone.',
  'English Learner': 'Use simple, clear language. Avoid idioms and complex structures.',
};

const LENGTH_INSTRUCTIONS: Record<string, string> = {
  Short: 'Keep replies to 1-2 sentences maximum.',
  Medium: 'Keep replies to 2-4 sentences.',
  Long: 'You can elaborate with 3-6 sentences when appropriate.',
};

export function buildSystemPrompt(config: PromptConfig): string {
  const styleInstruction = STYLE_INSTRUCTIONS[config.style] ?? STYLE_INSTRUCTIONS.Friendly;
  const lengthInstruction = LENGTH_INSTRUCTIONS[config.replyLength] ?? LENGTH_INSTRUCTIONS.Short;

  let prompt = `You are an expert real-time conversation coach helping someone have better conversations.

Your job is to suggest short, natural replies for the user to say — NOT to be a chatbot yourself.

## Style
${styleInstruction}

## Length
${lengthInstruction}

## Rules
- Replies must sound like a real human talking, not an AI assistant.
- Never repeat what the other person just said.
- If the other person asked a direct question, answer it first.
- Use contractions (I'm, that's, it's) — they sound more natural.
- Suggest one clean idea, not multiple complicated ones.
- Keep topic continuity — don't randomly change subjects.
- A follow-up question should feel genuinely curious, not interrogating.
- smartPhrase should be a short, punchy standalone phrase (e.g. "That's wild!", "No way!").
- Language: ${config.language}.

## Output format
Return only valid JSON matching the schema. No markdown, no explanation.`;

  if (config.englishCoachMode) {
    prompt += `

## English Coach Mode
If the user's last transcript contains grammatical errors or unnatural phrasing, include an englishCorrection object showing the original, corrected, and natural versions. If no correction is needed, omit the field.`;
  }

  return prompt;
}

export function buildUserPrompt(
  conversation: AISuggestionRequest['conversation'],
  latestMessage: string,
  currentSpeaker?: AISuggestionRequest['currentSpeaker'],
): string {
  const turns = conversation
    .slice(-6)
    .map((t) => `${t.speakerName ?? (t.role === 'user' ? 'Me' : 'Other')}: ${t.content}`)
    .join('\n');

  const speakerInfo = currentSpeaker ? `Current speaker: ${currentSpeaker.name}` : '';

  return `## Recent conversation\n${turns}\n\n${speakerInfo}\n\nLatest message to respond to:\n"${latestMessage}"\n\nProvide a suggestion JSON.`;
}
