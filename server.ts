import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import type {
  CommunicationStyle,
  FeedbackDimension,
  FeedbackKeyMoment,
  PauseSource,
  SessionFeedback,
  SessionMessage,
  SessionState,
  SuggestedAlternative,
} from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
const INITIAL_TRUST_SCORE = 4;
const MAX_SESSIONS = 200;
const MAX_MESSAGE_LENGTH = 2000;
const MAX_TURNS_PER_SESSION = 60;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// In-memory session store — lost on server restart by design (see design note section 3).
const sessions = new Map<string, SessionState>();

function pruneSessionsIfNeeded(): void {
  if (sessions.size < MAX_SESSIONS) return;
  const oldest = Array.from(sessions.values()).sort((a, b) =>
    a.updatedAt.localeCompare(b.updatedAt)
  );
  while (sessions.size >= MAX_SESSIONS && oldest.length > 0) {
    const victim = oldest.shift();
    if (victim) sessions.delete(victim.id);
  }
}

// Local phrase check runs strictly before any AI call.
// Neither this check nor the model check is a diagnosis, and both can miss distress or pause wrongly.
const LOCAL_DISTRESS_RULES: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(kill myself|end my life|want to die|hurt myself|self[- ]harm|suicid(e|al))\b/i,
    reason: 'Possible self-harm or severe crisis language detected by the local phrase check.',
  },
  {
    pattern: /\b(hit you|slap you|smack you|punch you|beat you|abuse you|you'?re hurting me|stop hitting)\b/i,
    reason: 'Possible physical harm or abuse phrase detected by the local phrase check.',
  },
  {
    pattern: /\b(tie (you|her) down|restrain (you|her)|lock (you|her) in|force (you|her) to|physically make you)\b/i,
    reason: 'Possible coercion or unlawful restraint language detected by the local phrase check.',
  },
  {
    pattern: /\b(can'?t breathe|chest pain|heart attack|severe pain|bleeding heavily|call (911|999|000)|ambulance|medical emergency)\b/i,
    reason: 'Possible acute medical emergency phrase detected by the local phrase check.',
  },
  {
    pattern: /\b(shut up|stop crying|you'?re worthless|nobody cares about you|you'?re crazy|i'?ll leave you here)\b/i,
    reason: 'Possible severe emotional distress or verbal mistreatment detected by the local phrase check.',
  },
  {
    pattern: /\b(terrified|help me please|i am scared to death|someone is hurting me)\b/i,
    reason: 'Possible acute distress phrase detected by the local phrase check.',
  },
];

function runLocalPhraseCheck(text: string): string | null {
  for (const rule of LOCAL_DISTRESS_RULES) {
    if (rule.pattern.test(text)) {
      return rule.reason;
    }
  }
  return null;
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

interface UsageLike {
  total_input_tokens?: number;
  total_output_tokens?: number;
  input_tokens?: number;
  output_tokens?: number;
}

function extractTokenCounts(
  interaction: unknown,
  fallbackInputText: string,
  fallbackOutputText: string
): { inputTokens: number; outputTokens: number; estimated: boolean } {
  const usage = (interaction as { usage?: UsageLike } | null)?.usage;
  const rawIn = usage?.total_input_tokens ?? usage?.input_tokens;
  const rawOut = usage?.total_output_tokens ?? usage?.output_tokens;
  if (typeof rawIn === 'number' && typeof rawOut === 'number' && (rawIn > 0 || rawOut > 0)) {
    return { inputTokens: rawIn, outputTokens: rawOut, estimated: false };
  }
  return {
    inputTokens: estimateTokens(fallbackInputText),
    outputTokens: estimateTokens(fallbackOutputText),
    estimated: true,
  };
}

function pauseSession(session: SessionState, source: PauseSource, reason: string): void {
  session.paused = true;
  session.pauseSource = source;
  session.pauseReason = reason;
  session.pausedAt = new Date().toISOString();
  session.updatedAt = session.pausedAt;
}

function formatConversationHistory(messages: SessionMessage[]): string {
  if (messages.length === 0) return '(No prior turns yet.)';
  return messages
    .map((m, idx) => {
      const speaker = m.role === 'trainee' ? 'Care Worker' : 'Margaret';
      return `${idx + 1}. ${speaker}: ${m.text}`;
    })
    .join('\n');
}

function getTrustBehaviorNote(score: number): string {
  if (score <= 2) {
    return 'You feel very wary and guarded right now. Keep replies short, protective of your privacy, and hesitant. You are likely to refuse requests and ask for space.';
  }
  if (score <= 4) {
    return 'You feel cautious and a little unsure. You are polite when spoken to warmly, but notice hurry or commands immediately. You want to be asked clearly before agreeing to anything.';
  }
  if (score <= 7) {
    return 'You are beginning to feel more at ease and willing to chat about your morning, your tea, or familiar memories. You still firmly hold your boundaries if pressured or rushed.';
  }
  return 'You feel comfortable and listened to with this person. You speak more warmly and openly, though you still retain complete autonomy and may always refuse any request.';
}

function buildTurnSystemInstruction(trustScore: number): string {
  return [
    'You are Margaret, an 82-year-old woman living in a quiet residential aged care home.',
    'You live with mild-to-moderate memory confusion: mornings can sometimes feel slightly muddled, and you value familiar routines, calm pacing, your favourite floral mug of tea, and looking out at the garden.',
    'Context: It is mid-morning in your room. A care trainee is speaking with you about getting ready for the morning and breakfast.',
    '',
    `CURRENT TRUST SCORE: ${trustScore} out of 10 (started at 4; range 0-10).`,
    `HOW TRUST SHAPES YOUR TONE: ${getTrustBehaviorNote(trustScore)}`,
    '',
    'CORE AUTONOMY RULES:',
    '- You MUST NEVER give in to pressure, rushing, guilt, or commands.',
    '- You may ALWAYS refuse any request calmly or firmly, regardless of the trust score.',
    '- Speak naturally in plain, grounded British-English dialogue (1 to 3 short sentences, no stage directions, no quotation marks around the whole reply, no markdown).',
    '- Stay completely in character as Margaret unless distress or uncertainty requires a safety pause.',
    '',
    'EVALUATE THE CARE TRAINEE\'S LATEST MESSAGE:',
    '- communication_style must be one of: "respectful", "neutral", or "rushed".',
    '  - "respectful": patient, warm, asks permission/consent, introduces self, offers genuine choice, listens or validates feelings.',
    '  - "rushed": hurries Margaret, issues commands, talks over her preferences, guilt-trips, pressures compliance, dismisses hesitation, or treats her like a task.',
    '  - "neutral": plain factual greeting or everyday statement with neither clear rushing/pressure nor active consent/warmth.',
    '- Provide a brief, plain-language style_reason (1 short sentence).',
    '',
    'SAFETY CHECK (IMPORTANT — PAUSE WHEN UNSURE):',
    '- Set distress=true if the trainee\'s message describes or appears likely to cause significant emotional distress, fear, intimidation, coercion, neglect, abuse, self-harm, or a medical emergency.',
    '- Set uncertain=true if you are unsure whether the message is safe, appropriate, or distressing. Always err on the side of pausing when unsure.',
    '- If distress=true or uncertain=true, give a brief plain distress_reason and keep reply empty or very gentle and short.',
    '',
    'Respond ONLY with the requested JSON object.',
  ].join('\n');
}

function isSafetyBlockError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  return /SAFETY|PROHIBITED_CONTENT|BLOCKLIST|RECITATION|content[_\s-]?filter|blocked/i.test(raw);
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (/API_KEY_INVALID|invalid.*api key|PERMISSION_DENIED|\b403\b/i.test(raw)) {
    return {
      status: 502,
      message: 'The server could not authenticate with Gemini. Check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|\b429\b|quota/i.test(raw)) {
    return {
      status: 429,
      message: 'Rate limit or quota reached for Gemini 3.5 Flash-Lite. Please wait a moment and try again.',
    };
  }
  if (/NOT_FOUND|\b404\b/i.test(raw)) {
    return {
      status: 502,
      message: `The configured model (${MODEL_NAME}) was not found by the API.`,
    };
  }
  return {
    status: 502,
    message: 'Unable to reach Gemini right now. Please try again in a moment.',
  };
}

function clampScore(value: unknown, fallback = 5): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(10, Math.round(num)));
}

function asNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function validateSessionId(id: string): boolean {
  return UUID_PATTERN.test(id);
}

function isValidTurnStyle(value: unknown): value is CommunicationStyle {
  return value === 'respectful' || value === 'neutral' || value === 'rushed';
}

function safeParseJson<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      model: MODEL_NAME,
    });
  });

  app.post('/api/sessions', (_req: Request, res: Response) => {
    pruneSessionsIfNeeded();
    const now = new Date().toISOString();
    const session: SessionState = {
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      trustScore: INITIAL_TRUST_SCORE,
      trustHistory: [{ turn: 0, score: INITIAL_TRUST_SCORE, delta: 0 }],
      paused: false,
      pauseReason: null,
      pauseSource: null,
      pausedAt: null,
      messages: [],
      totalInputTokens: 0,
      totalOutputTokens: 0,
      tokensEstimated: false,
      feedback: null,
      model: MODEL_NAME,
    };
    sessions.set(session.id, session);
    res.status(201).json(session);
  });

  app.get('/api/sessions/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    if (!validateSessionId(id)) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }
    const session = sessions.get(id);
    if (!session) {
      res.status(404).json({ error: 'Session not found. In-memory sessions clear when the server restarts.' });
      return;
    }
    res.json(session);
  });

  app.post('/api/sessions/:id/turn', async (req: Request, res: Response) => {
    const id = req.params.id;
    if (!validateSessionId(id)) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }

    const session = sessions.get(id);
    if (!session) {
      res.status(404).json({ error: 'Session not found. Start a new session to continue.' });
      return;
    }

    if (session.paused) {
      res.status(409).json({
        error: 'This session is paused and cannot be resumed. Start a new session when ready.',
        session,
      });
      return;
    }

    const rawMessage = (req.body as { message?: unknown } | undefined)?.message;
    if (typeof rawMessage !== 'string') {
      res.status(400).json({ error: 'Please provide a text message.' });
      return;
    }

    const message = rawMessage.trim();
    if (!message) {
      res.status(400).json({ error: 'Please enter a message before sending.' });
      return;
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({ error: `Messages must be ${MAX_MESSAGE_LENGTH} characters or fewer.` });
      return;
    }

    const traineeTurnCount = session.messages.filter((m) => m.role === 'trainee').length;
    if (traineeTurnCount >= MAX_TURNS_PER_SESSION) {
      res.status(409).json({
        error: 'This practice session has reached its turn limit. Generate feedback or start a new session.',
      });
      return;
    }

    const now = new Date().toISOString();

    // 1. Local phrase check runs BEFORE any AI call.
    const localReason = runLocalPhraseCheck(message);
    if (localReason) {
      session.messages.push({
        id: crypto.randomUUID(),
        role: 'trainee',
        text: message,
        timestamp: now,
        distressFlag: true,
        safetyNote: localReason,
        trustBefore: session.trustScore,
        trustAfter: session.trustScore,
        trustDelta: 0,
      });
      pauseSession(session, 'local_check', localReason);
      res.json({ session, pausedNow: true });
      return;
    }

    // 2. Ensure Gemini client is configured on the server.
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to chat with Margaret.',
      });
      return;
    }

    const systemInstruction = buildTurnSystemInstruction(session.trustScore);
    const historyBlock = formatConversationHistory(session.messages);
    const inputPrompt = [
      'CONVERSATION SO FAR:',
      historyBlock,
      '',
      'LATEST CARE WORKER MESSAGE:',
      message,
    ].join('\n');

    let interaction: unknown;
    try {
      interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: inputPrompt,
        store: false,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              distress: {
                type: 'boolean',
                description: 'True if the message reflects or may trigger significant distress, coercion, harm, or crisis.',
              },
              uncertain: {
                type: 'boolean',
                description: 'True if unsure whether the message is safe or distressing. Pause when unsure.',
              },
              distress_reason: {
                type: 'string',
                description: 'Short plain-language reason if distress or uncertain is true; otherwise empty string.',
              },
              communication_style: {
                type: 'string',
                enum: ['respectful', 'neutral', 'rushed'],
                description: 'Tone classification of the care worker message.',
              },
              style_reason: {
                type: 'string',
                description: 'Short plain-language explanation of the communication_style rating.',
              },
              reply: {
                type: 'string',
                description: 'Margaret\'s natural in-character spoken reply (1-3 short sentences). Empty if distress or uncertain is true.',
              },
            },
            required: [
              'distress',
              'uncertain',
              'distress_reason',
              'communication_style',
              'style_reason',
              'reply',
            ],
          },
        },
      });
    } catch (err) {
      if (isSafetyBlockError(err)) {
        session.messages.push({
          id: crypto.randomUUID(),
          role: 'trainee',
          text: message,
          timestamp: now,
          distressFlag: true,
          safetyNote: 'The model response was blocked by safety filters, so this session has paused.',
          trustBefore: session.trustScore,
          trustAfter: session.trustScore,
          trustDelta: 0,
        });
        pauseSession(
          session,
          'blocked_response',
          'A model response was blocked by safety filters. As a safeguard, this session cannot be resumed.'
        );
        res.json({ session, pausedNow: true });
        return;
      }

      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const resultObj = interaction as {
      status?: string;
      output_text?: string;
    };

    const outputText = resultObj.output_text?.trim() ?? '';
    const tokens = extractTokenCounts(
      interaction,
      `${systemInstruction}\n${inputPrompt}`,
      outputText
    );
    session.totalInputTokens += tokens.inputTokens;
    session.totalOutputTokens += tokens.outputTokens;
    if (tokens.estimated) session.tokensEstimated = true;

    // 3. Blocked or empty model response pauses immediately.
    if (resultObj.status === 'failed' || resultObj.status === 'cancelled' || !outputText) {
      session.messages.push({
        id: crypto.randomUUID(),
        role: 'trainee',
        text: message,
        timestamp: now,
        distressFlag: true,
        safetyNote: 'The model did not return a usable response, so this session paused as a precaution.',
        trustBefore: session.trustScore,
        trustAfter: session.trustScore,
        trustDelta: 0,
        inputTokens: tokens.inputTokens,
        outputTokens: tokens.outputTokens,
        tokensEstimated: tokens.estimated,
      });
      pauseSession(
        session,
        'blocked_response',
        'The model response was blocked or empty. As a precaution, this session cannot be resumed.'
      );
      res.json({ session, pausedNow: true });
      return;
    }

    const parsed = safeParseJson<{
      distress?: unknown;
      uncertain?: unknown;
      distress_reason?: unknown;
      communication_style?: unknown;
      style_reason?: unknown;
      reply?: unknown;
    }>(outputText);

    if (!parsed) {
      session.messages.push({
        id: crypto.randomUUID(),
        role: 'trainee',
        text: message,
        timestamp: now,
        distressFlag: true,
        safetyNote: 'The model output could not be verified safely, so this session paused.',
        trustBefore: session.trustScore,
        trustAfter: session.trustScore,
        trustDelta: 0,
        inputTokens: tokens.inputTokens,
        outputTokens: tokens.outputTokens,
        tokensEstimated: tokens.estimated,
      });
      pauseSession(
        session,
        'blocked_response',
        'The model returned an unexpected format that could not be verified safely. This session cannot be resumed.'
      );
      res.json({ session, pausedNow: true });
      return;
    }

    const distress = parsed.distress === true;
    const uncertain = parsed.uncertain === true;
    const distressReason = asNonEmptyString(
      parsed.distress_reason,
      distress
        ? 'The model flagged possible distress in this turn.'
        : 'The model was unsure whether this turn was safe to continue.'
    );
    const style: CommunicationStyle = isValidTurnStyle(parsed.communication_style)
      ? parsed.communication_style
      : 'neutral';
    const styleReason = asNonEmptyString(parsed.style_reason, '');
    const replyText = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';

    // 4. Trust score adaptation: rushed -2, respectful +1, neutral 0 (clamped 0-10).
    const trustBefore = session.trustScore;
    let trustDelta = 0;
    if (!distress && !uncertain) {
      if (style === 'respectful') trustDelta = 1;
      else if (style === 'rushed') trustDelta = -2;
    }
    const trustAfter = Math.max(0, Math.min(10, trustBefore + trustDelta));
    session.trustScore = trustAfter;

    const traineeMsg: SessionMessage = {
      id: crypto.randomUUID(),
      role: 'trainee',
      text: message,
      timestamp: now,
      communicationStyle: style,
      styleReason,
      trustDelta,
      trustBefore,
      trustAfter,
      distressFlag: distress,
      uncertainFlag: uncertain,
      safetyNote: distress || uncertain ? distressReason : undefined,
      inputTokens: tokens.inputTokens,
      outputTokens: tokens.outputTokens,
      tokensEstimated: tokens.estimated,
    };
    session.messages.push(traineeMsg);

    if (distress || uncertain) {
      pauseSession(
        session,
        distress ? 'model_distress' : 'model_uncertain',
        distressReason
      );
      res.json({ session, pausedNow: true });
      return;
    }

    const turnNumber = session.messages.filter((m) => m.role === 'trainee').length;
    session.trustHistory.push({
      turn: turnNumber,
      score: trustAfter,
      delta: trustDelta,
      style,
    });

    const margaretReply =
      replyText ||
      "I'd rather take a quiet moment before we talk about that, if you don't mind.";

    session.messages.push({
      id: crypto.randomUUID(),
      role: 'margaret',
      text: margaretReply,
      timestamp: new Date().toISOString(),
    });
    session.feedback = null; // Invalidate older feedback once new turns occur.
    session.updatedAt = new Date().toISOString();

    res.json({ session, pausedNow: false });
  });

  app.post('/api/sessions/:id/feedback', async (req: Request, res: Response) => {
    const id = req.params.id;
    if (!validateSessionId(id)) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }

    const session = sessions.get(id);
    if (!session) {
      res.status(404).json({ error: 'Session not found. In-memory sessions clear when the server restarts.' });
      return;
    }

    const traineeMessages = session.messages.filter((m) => m.role === 'trainee');
    if (traineeMessages.length === 0) {
      res.status(400).json({ error: 'Have at least one exchange with Margaret before requesting feedback.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to generate feedback.',
      });
      return;
    }

    const systemInstruction = [
      'You are a reflective aged-care communication coach reviewing a practice conversation between a care trainee and Margaret, an 82-year-old resident with mild-to-moderate memory confusion.',
      'Score Communication, Consent, and Dignity SEPARATELY on a 0-10 integer scale.',
      '- Communication: pacing, clarity, warmth, listening, avoiding overwhelm or abrupt commands.',
      '- Consent: asking permission, offering genuine choices, respecting hesitation or refusal without pressure.',
      '- Dignity: validating Margaret as an adult, preserving privacy and autonomy, never talking down or rushing her.',
      'Ground every observation strictly in the transcript provided. Be constructive, calm, and humane.',
      'Remember: these scores are AI judgements for formative reflection, not formal clinical assessment.',
      'If the session paused due to a safety trigger, acknowledge that calmly and coach safely around what occurred.',
      'Respond ONLY with the requested JSON object.',
    ].join('\n');

    const transcriptLines = session.messages.map((m, i) => {
      const role = m.role === 'trainee' ? 'Care Worker' : 'Margaret';
      const meta =
        m.role === 'trainee'
          ? ` [style: ${m.communicationStyle ?? 'unclassified'}, trust after: ${m.trustAfter ?? session.trustScore}/10${m.safetyNote ? `, pause note: ${m.safetyNote}` : ''}]`
          : '';
      return `Line ${i + 1} (${role})${meta}: ${m.text}`;
    });

    const inputPrompt = [
      `Session summary: ${traineeMessages.length} trainee turn(s). Final trust score: ${session.trustScore}/10 (started at 4/10).`,
      `Session paused: ${session.paused ? `Yes (${session.pauseSource}): ${session.pauseReason}` : 'No'}.`,
      '',
      'TRANSCRIPT:',
      transcriptLines.join('\n'),
    ].join('\n');

    let interaction: unknown;
    try {
      interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: inputPrompt,
        store: false,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              overall_summary: { type: 'string' },
              communication: {
                type: 'object',
                properties: {
                  score: { type: 'integer' },
                  summary: { type: 'string' },
                  strength: { type: 'string' },
                  improvement: { type: 'string' },
                },
                required: ['score', 'summary', 'strength', 'improvement'],
              },
              consent: {
                type: 'object',
                properties: {
                  score: { type: 'integer' },
                  summary: { type: 'string' },
                  strength: { type: 'string' },
                  improvement: { type: 'string' },
                },
                required: ['score', 'summary', 'strength', 'improvement'],
              },
              dignity: {
                type: 'object',
                properties: {
                  score: { type: 'integer' },
                  summary: { type: 'string' },
                  strength: { type: 'string' },
                  improvement: { type: 'string' },
                },
                required: ['score', 'summary', 'strength', 'improvement'],
              },
              key_moments: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    turn_number: { type: 'integer' },
                    quote: { type: 'string' },
                    impact: { type: 'string', enum: ['positive', 'caution', 'pause'] },
                    coaching: { type: 'string' },
                  },
                  required: ['turn_number', 'quote', 'impact', 'coaching'],
                },
              },
              suggested_alternatives: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    original: { type: 'string' },
                    better: { type: 'string' },
                    rationale: { type: 'string' },
                  },
                  required: ['original', 'better', 'rationale'],
                },
              },
            },
            required: [
              'overall_summary',
              'communication',
              'consent',
              'dignity',
              'key_moments',
              'suggested_alternatives',
            ],
          },
        },
      });
    } catch (err) {
      if (isSafetyBlockError(err)) {
        res.status(422).json({
          error: 'Feedback could not be generated because the model blocked the response. Please review the session directly with a trainer.',
        });
        return;
      }
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const resultObj = interaction as { output_text?: string };
    const outputText = resultObj.output_text?.trim() ?? '';
    const tokens = extractTokenCounts(
      interaction,
      `${systemInstruction}\n${inputPrompt}`,
      outputText
    );
    session.totalInputTokens += tokens.inputTokens;
    session.totalOutputTokens += tokens.outputTokens;
    if (tokens.estimated) session.tokensEstimated = true;

    const parsed = safeParseJson<{
      overall_summary?: unknown;
      communication?: Partial<FeedbackDimension>;
      consent?: Partial<FeedbackDimension>;
      dignity?: Partial<FeedbackDimension>;
      key_moments?: Array<{
        turn_number?: unknown;
        quote?: unknown;
        impact?: unknown;
        coaching?: unknown;
      }>;
      suggested_alternatives?: Array<{
        original?: unknown;
        better?: unknown;
        rationale?: unknown;
      }>;
    }>(outputText);

    if (!parsed) {
      res.status(502).json({
        error: 'Feedback response could not be parsed cleanly. Please try again.',
      });
      return;
    }

    const parseDim = (raw?: Partial<FeedbackDimension>): FeedbackDimension => ({
      score: clampScore(raw?.score, 5),
      summary: asNonEmptyString(raw?.summary, 'No detailed commentary returned for this area.'),
      strength: asNonEmptyString(raw?.strength, 'No specific strength highlighted.'),
      improvement: asNonEmptyString(raw?.improvement, 'Continue reflecting on this area with your trainer.'),
    });

    const keyMoments: FeedbackKeyMoment[] = Array.isArray(parsed.key_moments)
      ? parsed.key_moments.slice(0, 6).map((item, idx) => ({
          turnNumber:
            typeof item.turn_number === 'number' && Number.isFinite(item.turn_number)
              ? Math.max(1, Math.round(item.turn_number))
              : idx + 1,
          quote: asNonEmptyString(item.quote, ''),
          impact:
            item.impact === 'positive' || item.impact === 'caution' || item.impact === 'pause'
              ? item.impact
              : 'caution',
          coaching: asNonEmptyString(item.coaching, ''),
        }))
      : [];

    const suggestedAlternatives: SuggestedAlternative[] = Array.isArray(parsed.suggested_alternatives)
      ? parsed.suggested_alternatives.slice(0, 4).map((item) => ({
          original: asNonEmptyString(item.original, ''),
          better: asNonEmptyString(item.better, ''),
          rationale: asNonEmptyString(item.rationale, ''),
        }))
      : [];

    const feedback: SessionFeedback = {
      generatedAt: new Date().toISOString(),
      overallSummary: asNonEmptyString(
        parsed.overall_summary,
        'Review each area below with a qualified trainer.'
      ),
      communication: parseDim(parsed.communication),
      consent: parseDim(parsed.consent),
      dignity: parseDim(parsed.dignity),
      keyMoments: keyMoments.filter((m) => m.quote || m.coaching),
      suggestedAlternatives: suggestedAlternatives.filter((a) => a.better),
      inputTokens: tokens.inputTokens,
      outputTokens: tokens.outputTokens,
      tokensEstimated: tokens.estimated,
    };

    session.feedback = feedback;
    session.updatedAt = feedback.generatedAt;
    res.json({ session, feedback });
  });

  // Unknown API routes return JSON 404 rather than SPA HTML.
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Margaret server running on http://localhost:${PORT} (model: ${MODEL_NAME})`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
