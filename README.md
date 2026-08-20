# Morphine Assistant (Free4Talk AI Wingman & Room Automation)

A production-quality Chrome Extension that acts as a real-time AI conversation assistant, speech coach, and advanced room automation tool for the [Free4Talk](https://free4talk.com) platform.

It listens to your microphone and tab audio, transcribes speech in real time via Deepgram, generates instant natural replies via Groq LLM (Llama 3.3) or Google Gemini, and includes comprehensive room moderation & auto-kick automation — all housed inside an ultra-customizable true glassmorphic floating UI.

---

## Architecture

```
Free4Talk Tab
    │
    ├── User Microphone ──────────────────┐
    │                                     │
    └── Tab Audio ──────────────────────┐ │
                                        ↓ ↓
                              Offscreen Document
                              ├── VAD (energy-based)
                              ├── Deepgram WS (local)   ← mic stream
                              └── Deepgram WS (remote)  ← tab stream
                                        │
                              Service Worker (MV3)
                                        │
                              Content Script (React)
                              └── WingmanWidget (Glassmorphism UI)
                                        │
                                   Backend API (Fastify)
                                        │
                                   Groq LLM (llama-3.3-70b)
                                        │
                              Structured JSON Response
                                        │
                               UI → Suggestions displayed
```

### Layer responsibilities

| Layer | File | Responsibility |
|---|---|---|
| Content Script | `content/index.tsx` | Mount React UI, route messages |
| Service Worker | `background/service-worker.ts` | Orchestrate, tab capture, offscreen lifecycle |
| Offscreen Doc | `offscreen/offscreen.ts` | Audio capture, Deepgram WebSocket |
| Audio Router | `offscreen/audioRouter.ts` | Mic + Tab separate pipelines |
| VAD | `offscreen/vad.ts` | Energy-based voice detection |
| Deepgram | `offscreen/deepgram.ts` | Streaming STT, reconnect |
| F4T Adapter | `content/free4talk/adapter.ts` | All DOM-specific Free4Talk logic |
| Backend | `server/src/server.ts` | Fastify API, CORS, rate limiting |
| Groq Service | `server/src/services/groq.ts` | LLM calls, retries, validation |
| Prompt Engine | `server/src/services/promptEngine.ts` | Style-aware prompts |

---

## Prerequisites

- **Node.js** ≥ 20
- **Chrome** ≥ 116 (Manifest V3 with Offscreen API)
- **Deepgram** account → API key (https://console.deepgram.com)
- **Groq** account → API key (https://console.groq.com)

---

## Setup

### 1. Clone and install

```bash
cd free4talk-wingman
npm install
```

This installs all workspace dependencies (server + extension) from the root.

### 2. Configure environment

```bash
cp .env.example server/.env
```

Edit `server/.env`:

```env
PORT=3000
NODE_ENV=development

GROQ_API_KEY=gsk_your_groq_key_here
GROQ_MODEL=llama-3.3-70b-versatile

DEEPGRAM_API_KEY=your_deepgram_key_here

ALLOWED_ORIGINS=chrome-extension://
API_SECRET=your_random_secret_here
```

> **Security**: Never commit `.env`. API keys live only on the backend — the extension fetches a Deepgram token from your server, never from hardcoded frontend code.

---

## Running in Development

### Start the backend

```bash
npm run dev:server
```

Server starts at `http://localhost:3000`. Verify:

```bash
curl http://localhost:3000/health
# → {"status":"ok","timestamp":"...","version":"0.1.0"}
```

### Build the extension (watch mode)

```bash
npm run dev:extension
```

Vite rebuilds on every file change. Output goes to `extension/dist/`.

---

## Loading the Extension in Chrome

1. Open Chrome → `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the folder: `free4talk-wingman/extension/dist/`
5. The **Free4Talk AI Wingman** icon appears in your toolbar

> If you rebuild the extension, Chrome auto-reloads it. You may need to refresh Free4Talk tabs.

---

## Production Build

```bash
npm run build:server     # Compiles server TypeScript → server/dist/
npm run build:extension  # Bundles extension → extension/dist/
# or both:
npm run build
```

Start production server:

```bash
cd server && node dist/server.js
```

---

## How It Works

1. **Navigate to** `https://free4talk.com` → the floating widget appears automatically
2. **Click "Start Assistant"** in the widget
3. Chrome asks for **microphone permission** → allow
4. Chrome asks for **tab capture permission** → allow
5. The widget shows initialization progress:
   ```
   ✓ Microphone
   ✓ Tab Audio
   ✓ Speech Recognition
   ✓ AI
   Assistant Ready
   ```
6. Speak or let the other person speak → transcripts appear
7. AI suggestions appear: **Natural Reply**, **Follow-up**, **Smart Phrase**
8. Click any suggestion to **copy it**
9. Click **Stop** (⏹) to immediately shut down all audio and WebSocket connections

---

## Project Structure

```
free4talk-wingman/
├── extension/
│   ├── manifest.json           # MV3 manifest
│   ├── vite.config.ts          # Multi-entry Vite build
│   ├── popup/                  # Extension popup UI
│   ├── content/
│   │   ├── ui/                 # React widget components
│   │   ├── free4talk/          # DOM adapter + speaker detection
│   │   └── state/              # Zustand store
│   ├── background/             # Service worker + messaging
│   ├── offscreen/              # Audio engine + Deepgram
│   └── shared/                 # Events, types, constants
│
├── server/
│   └── src/
│       ├── server.ts           # Fastify entry
│       ├── routes/             # /health, /api/ai/suggestion, /api/deepgram/token
│       ├── services/           # groq.ts, deepgram.ts, promptEngine.ts
│       ├── middleware/         # auth.ts, rateLimit.ts
│       └── config/env.ts
│
└── shared/
    ├── types/                  # transcript.ts, conversation.ts, aiResponse.ts
    └── schemas/                # aiResponse.schema.ts + validator
```

---

## Configuration (Popup)

Click the extension icon to open the popup. You can configure:

| Setting | Options | Default |
|---|---|---|
| Language | English, Spanish, French, German, Portuguese, Turkish | English |
| Style | Friendly, Casual, Confident, Funny, Professional, English Learner | Friendly |
| Reply Length | Short, Medium, Long | Short |
| English Coach Mode | On / Off | Off |

Settings are saved via `chrome.storage.local`.

---

## Free4Talk DOM Adapter

The `content/free4talk/adapter.ts` file centralizes all Free4Talk-specific DOM selectors.

**If Free4Talk changes its UI**, only update the `SELECTORS` object in that file:

```ts
const SELECTORS = {
  roomContainer: '[class*="room"]',
  participantTile: '[class*="participant"]',
  activeSpeaker: '[class*="speaking"]',
  nameLabel: '[class*="name"]',
  localUser: '[class*="local"]',
};
```

Enable `DEBUG_MODE` (auto-enabled in development) to print detected elements to the console.

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Server health check |
| `POST` | `/api/ai/suggestion` | Generate AI conversation suggestions |
| `GET` | `/api/deepgram/token` | Fetch Deepgram API key for browser |

### `POST /api/ai/suggestion`

**Request:**
```json
{
  "conversation": [
    { "role": "other", "content": "Where are you from?", "speakerName": "John" }
  ],
  "currentSpeaker": { "name": "John", "isLocal": false },
  "userPreferences": { "language": "English", "style": "Friendly", "replyLength": "Short", "englishCoachMode": false },
  "latestMessage": "Where are you from?"
}
```

**Response:**
```json
{
  "requestId": "abc123",
  "reply": "I'm from India, actually! Whereabouts are you based?",
  "followUp": "Have you been to India before?",
  "smartPhrase": "Small world!",
  "topic": "Travel",
  "confidence": 0.92
}
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Server port (default: 3000) |
| `NODE_ENV` | No | `development` or `production` |
| `GROQ_API_KEY` | **Yes** | Your Groq API key |
| `GROQ_MODEL` | No | Groq model (default: `llama-3.3-70b-versatile`) |
| `DEEPGRAM_API_KEY` | **Yes** | Your Deepgram API key |
| `ALLOWED_ORIGINS` | No | Comma-separated allowed origins |
| `API_SECRET` | No | Optional secret for `X-Api-Secret` header auth |

---

## Troubleshooting

### Widget doesn't appear on Free4Talk
- Ensure the extension is loaded from `extension/dist/` (not the source folder)
- Check `chrome://extensions` → verify the extension is enabled
- Refresh the Free4Talk tab after loading the extension

### "Backend Offline" in popup
- Make sure `npm run dev:server` is running
- Check `http://localhost:3000/health` in your browser
- Verify `server/.env` exists with your API keys

### Microphone not captured
- Chrome requires HTTPS or localhost for `getUserMedia`
- Check that you granted microphone permission when prompted
- Open DevTools → Console on the Free4Talk tab for `[Wingman]` logs

### Tab audio not captured
- `tabCapture` requires the extension to have `activeTab` permission
- Click "Start Assistant" from within the Free4Talk tab, not the popup

### Deepgram not connecting
- Verify `DEEPGRAM_API_KEY` is set in `server/.env`
- Check that `http://localhost:3000/api/deepgram/token` returns a key
- Look for `[Wingman] Deepgram connected` in the offscreen document console

### Free4Talk speaker not detected
- Open DevTools on the Free4Talk tab
- Look for `[Wingman] Free4Talk DOM Debug:` output
- Update selectors in `extension/content/free4talk/adapter.ts` to match

### TypeScript errors in server
```bash
cd free4talk-wingman
node_modules/.bin/tsc.cmd --noEmit -p server/tsconfig.json
```

### Extension TypeScript errors
```bash
cd free4talk-wingman/extension
node_modules/typescript/bin/tsc --noEmit
```

---

## Security Notes

- **No API keys in the extension** — The extension fetches a Deepgram token from your backend. Your Groq key never leaves the server.
- **Rate limiting** — The backend applies a 30 req/min rate limit by default.
- **CORS** — Only `chrome-extension://` origins and configured origins are allowed.
- **No audio storage** — Raw audio is never saved. It's streamed directly to Deepgram and discarded.
- **No conversation storage** — Transcripts are held in memory only. They're cleared when Stop is clicked.

---

## Future Roadmap

The codebase is designed to support these features without major refactoring:

- [ ] PostgreSQL conversation history
- [ ] Redis caching + session management
- [ ] Multiple AI providers (OpenAI, Anthropic fallback)
- [ ] Subscription system + usage limits
- [ ] Pronunciation feedback
- [ ] Vocabulary suggestions
- [ ] Conversation quality score
- [ ] Multilingual support
- [ ] Offline UI fallback
- [ ] Analytics dashboard

---

## Development Commands

```bash
# Install all dependencies
npm install

# Start backend (dev with hot reload)
npm run dev:server

# Build extension (watch mode)
npm run dev:extension

# Build everything for production
npm run build

# Build only server
npm run build:server

# Build only extension
npm run build:extension

# Run tests
npm test
```
>>>>>>> d0a37c6 (feat: Morphine Assistant - Real-time Voice AI and Free4Talk Room Automation)
