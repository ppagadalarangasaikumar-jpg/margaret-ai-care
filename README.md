# Margaret — Care Communication Simulator

An interactive, voice-enabled training simulator featuring **Margaret** (an 82-year-old residential aged-care resident with mild-to-moderate memory confusion). Trainees practice respectful, consent-led communication using **Web Speech API** voice input/output and a server-side REST API powered by **Gemini 3.5 Flash-Lite**.

## Features

- **Single structured JSON call per turn** — Evaluates distress, uncertainty, communication style (`respectful`, `neutral`, or `rushed`), and returns Margaret's in-character reply.
- **In-memory session history & adaptive trust** — Each session stores its conversation history in server memory and passes it on every turn. Trust starts at **4** (range **0–10**): respectful messages add **+1**, rushed messages subtract **−2**, and neutral messages leave it unchanged. Margaret is instructed never to give in to pressure and may always refuse.
- **Pre-call safety check & irreversible pause** — A local phrase check runs strictly before any AI call. Distress flags, model uncertainty, or blocked/empty model responses immediately pause the session. Once paused, a session cannot be resumed (`HTTP 409`).
- **Browser voice support (Web Speech API)** — Supports speech-to-text microphone input and configurable text-to-speech playback for Margaret's replies.
- **Structured reflective feedback** — Scores **Communication**, **Consent**, and **Dignity** separately (0–10), highlights key transcript moments, and suggests alternative phrasings.
- **Built-in Design Note & cost estimator** — Documents the full architecture, safety limits, interactive December 2026 token cost calculator, and links to `public/assets/aistudio/Design_Note_24677302.pdf`.

## Project Structure

```text
├── public/assets/aistudio/Design_Note_24677302.pdf
├── server.ts                  # Express REST API, safety screening, Gemini 3.5 Flash-Lite client
├── src/
│   ├── App.tsx                # Main application shell
│   ├── types.ts               # Shared TypeScript interfaces
│   ├── lib/
│   │   ├── cost.ts            # Token cost estimation logic
│   │   └── speech.ts          # Web Speech API helpers (STT & TTS)
│   └── components/
│       ├── TopBar.tsx
│       ├── PracticeView.tsx
│       ├── TrustGauge.tsx
│       ├── SessionPausedBanner.tsx
│       ├── FeedbackView.tsx
│       └── DesignNoteView.tsx
├── .env.example
└── package.json
