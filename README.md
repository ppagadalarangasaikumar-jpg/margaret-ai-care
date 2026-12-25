# Margaret — Care Communication Simulator

An interactive training prototype for practising calm, respectful, consent-led conversations in an aged-care setting. Trainees speak with **Margaret**, a fictional 82-year-old resident who sometimes experiences memory confusion, and receive reflective feedback on communication, consent, and dignity.

The app uses a React + TypeScript interface, an Express REST API, Google's Gemini API for simulated dialogue and feedback, and browser speech APIs for optional voice interaction.

> **Training prototype only:** Margaret is fictional. This application is not a clinical tool, diagnostic system, safeguarding service, or formal assessment. AI-generated scores and coaching require review by a qualified trainer. Do not enter real resident, patient, or other sensitive personal information.

## Preview

![Margaret application screenshot](public/assets/aistudio/Screenshot_2026-12-23_151742_40f308ef.png)

## What it demonstrates

- **Conversation practice:** Start a session and exchange messages with Margaret.
- **Adaptive trust indicator:** Trust begins at 4/10. The server adjusts it using the communication-style classification returned by the model: respectful (+1), neutral (0), or rushed (-2), bounded to 0–10.
- **Safety-first pauses:** A local phrase check runs before a model call. Model-reported distress or uncertainty, blocked output, and unusable model responses can also pause a session. A paused session cannot be resumed; start a new session instead.
- **Optional voice interaction:** Browser speech recognition and speech synthesis can be used where the browser supports them and permission is granted.
- **Reflective feedback:** Generate separate 0–10 feedback for Communication, Consent, and Dignity, with key moments and suggested alternative wording.
- **Design note and cost estimator:** Open the in-app Design Note for architecture, limitations, and configurable token-cost estimates.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite |
| Styling | Tailwind CSS 4 |
| Backend | Node.js, Express |
| AI | Google Gen AI SDK (`@google/genai`) |
| Voice | Browser Web Speech APIs |
| Icons | Lucide React |

## Project structure

```text
.
├── public/
│   └── assets/aistudio/       # Design note PDF and project screenshot
├── src/
│   ├── components/            # Practice, trust, pause, feedback and design-note UI
│   ├── lib/                   # Speech helpers and token-cost calculations
│   ├── App.tsx                # Main application state and navigation
│   ├── index.css              # Global styles and Tailwind theme
│   ├── main.tsx               # React entry point
│   └── types.ts               # Shared TypeScript types
├── .env.example               # Environment-variable template
├── index.html
├── server.ts                  # Express API, session logic and Gemini integration
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Requirements

- Node.js **22.12 or newer** (and npm).
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).
- A modern browser. Microphone input requires browser support and permission; use localhost or HTTPS.

## Run locally (Windows PowerShell)

1. Clone the repository and enter the folder:

   ```powershell
   git clone https://github.com/ppagadalarangasaikumar-jpg/margaret-ai-care.git
   cd margaret-ai-care
   ```

2. Install dependencies:

   ```powershell
   npm install
   ```

3. Create your local environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Open `.env` and replace the placeholder with your own key:

   ```dotenv
   GEMINI_API_KEY=your_gemini_api_key
   GEMINI_MODEL=gemini-3.5-flash-lite
   PORT=3000
   ```

   Keep `.env` private. It is excluded by `.gitignore`; never commit API keys or paste them into issues, screenshots, or chat.

5. Start the app:

   ```powershell
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000). Check the backend at [http://localhost:3000/api/health](http://localhost:3000/api/health).

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Express server with Vite development middleware |
| `npm run lint` | Run the TypeScript compiler without emitting files |
| `npm run build` | Build the frontend into `dist/` |
| `npm start` | Start the server |
| `npm run preview` | Preview the Vite build |

Production-style local run (PowerShell):

```powershell
npm run lint
npm run build
$env:NODE_ENV = "production"
npm start
```

The server serves the built `dist/` frontend when `NODE_ENV=production` and the build exists.

## Configuration

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | For AI replies and feedback | — | Server-side Gemini API key |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model identifier |
| `PORT` | No | `3000` | HTTP port |

The model can be changed using `GEMINI_MODEL` if your Google AI Studio project has access to that model. Check the [Gemini API model documentation](https://ai.google.dev/gemini-api/docs/models) before changing it.

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Reports server health, key configuration status, and selected model |
| POST | `/api/sessions` | Creates a new practice session |
| GET | `/api/sessions/:id` | Retrieves a session |
| POST | `/api/sessions/:id/turn` | Sends a trainee message and receives Margaret's reply |
| POST | `/api/sessions/:id/feedback` | Generates reflective session feedback |

## Important limitations

- **In-memory sessions:** Conversation state is held in server memory and is lost when the server restarts. This is intentional for the prototype; it is not persistent storage.
- **Single-process prototype:** In-memory sessions are not shared across multiple server instances. Use a persistent store and shared session strategy before scaling.
- **AI variability:** Replies, communication classifications, and feedback can be inaccurate or inconsistent. They must not be treated as clinical or formal evaluation.
- **Phrase checks are limited:** A local phrase check and model safety signals cannot detect every unsafe situation. A qualified human trainer must remain available.
- **Voice support varies:** Web Speech API availability and behaviour differ by browser, operating system, and language.
- **No authentication:** The prototype is intended for local/demo use. Add authentication, authorization, rate limiting, monitoring, and appropriate data governance before exposing it to public users.

## Safety and privacy

Use fictional practice content only. Do not submit real names, health details, care records, or other sensitive personal data. Keep API credentials on the server in environment variables or your hosting provider's secret manager.

## Design note

The in-app Design Note links to [the project design note PDF](public/assets/aistudio/Design_Note_24677302.pdf).

## Author

**Pagadala Rangasaikumar**  
GitHub: [@ppagadalarangasaikumar-jpg](https://github.com/ppagadalarangasaikumar-jpg)

## License

No license file is currently included. All rights remain with the repository owner unless a license is added.
