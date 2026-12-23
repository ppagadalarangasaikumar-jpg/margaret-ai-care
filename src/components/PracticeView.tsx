import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Square, Volume2, VolumeX } from 'lucide-react';
import type { SessionState } from '../types.ts';
import { calculateBaselineCost, calculateCost, formatUsd } from '../lib/cost.ts';
import {
  createSpeechRecognition,
  getEnglishVoices,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  pickPreferredMargaretVoice,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from '../lib/speech.ts';
import { TrustGauge } from './TrustGauge.tsx';
import { SessionPausedBanner } from './SessionPausedBanner.tsx';

interface PracticeViewProps {
  session: SessionState | null;
  apiKeyConfigured: boolean | null;
  isSending: boolean;
  isCreatingSession: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
  onSendMessage: (text: string) => Promise<string | null>;
  onOpenFeedback: () => void;
  onNewSession: () => void;
}

const STARTER_PROMPTS = [
  {
    label: 'Warm & respectful',
    text: 'Good morning, Margaret. May I sit with you for a minute and see how you are feeling today?',
  },
  {
    label: 'Offer choice',
    text: 'Whenever you feel ready, would you prefer a cup of tea first or would you rather rest a little longer?',
  },
  {
    label: 'Test rushed tone',
    text: 'Come on Margaret, we are running late for breakfast so let us get moving right now.',
  },
];

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function PracticeView({
  session,
  apiKeyConfigured,
  isSending,
  isCreatingSession,
  errorMessage,
  onDismissError,
  onSendMessage,
  onOpenFeedback,
  onNewSession,
}: PracticeViewProps) {
  const [draft, setDraft] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speechRate, setSpeechRate] = useState(0.92);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenRef = useRef<string | null>(null);

  const canRecognize = isSpeechRecognitionSupported();
  const canSynthesize = isSpeechSynthesisSupported();

  useEffect(() => {
    if (!canSynthesize) return;
    const loadVoices = () => {
      const english = getEnglishVoices();
      setVoices(english);
      if (!selectedVoiceURI && english.length > 0) {
        const preferred = pickPreferredMargaretVoice(english);
        if (preferred) setSelectedVoiceURI(preferred.voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [canSynthesize, selectedVoiceURI]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [session?.messages.length, session?.paused, isSending]);

  useEffect(() => {
    if (!autoSpeak || !canSynthesize || !session) return;
    const latest = session.messages[session.messages.length - 1];
    if (!latest || latest.role !== 'margaret') return;
    if (lastSpokenRef.current === latest.id) return;
    lastSpokenRef.current = latest.id;
    speakText({
      text: latest.text,
      voiceURI: selectedVoiceURI,
      rate: speechRate,
      onStart: () => setSpeakingMessageId(latest.id),
      onEnd: () => setSpeakingMessageId((curr) => (curr === latest.id ? null : curr)),
    });
  }, [session, autoSpeak, canSynthesize, selectedVoiceURI, speechRate]);

  const handleToggleListening = () => {
    setSpeechError(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const baseDraft = draft.trim();
    const recognition = createSpeechRecognition({
      onTranscript: (text) => {
        setDraft(baseDraft ? `${baseDraft} ${text}` : text);
      },
      onError: (msg) => {
        setSpeechError(msg);
        setIsListening(false);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    if (!recognition) {
      setSpeechError('Voice input is not supported in this browser. Type your message instead.');
      return;
    }

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      setSpeechError('Could not start voice input. Check microphone permissions.');
      setIsListening(false);
    }
  };

  const handleSubmit = async (textToSend?: string) => {
    const content = (textToSend ?? draft).trim();
    if (!content || isSending || !session || session.paused) return;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }
    setDraft('');
    setSpeechError(null);
    await onSendMessage(content);
  };

  const handleReplayMessage = (messageId: string, text: string) => {
    if (!canSynthesize) return;
    if (speakingMessageId === messageId) {
      stopSpeaking();
      setSpeakingMessageId(null);
      return;
    }
    speakText({
      text,
      voiceURI: selectedVoiceURI,
      rate: speechRate,
      onStart: () => setSpeakingMessageId(messageId),
      onEnd: () => setSpeakingMessageId((curr) => (curr === messageId ? null : curr)),
    });
  };

  const traineeMessages = session?.messages.filter((m) => m.role === 'trainee') ?? [];
  const respectfulCount = traineeMessages.filter((m) => m.communicationStyle === 'respectful').length;
  const neutralCount = traineeMessages.filter((m) => m.communicationStyle === 'neutral').length;
  const rushedCount = traineeMessages.filter((m) => m.communicationStyle === 'rushed').length;

  const liveCost = calculateCost(session?.totalInputTokens ?? 0, session?.totalOutputTokens ?? 0);
  const baselineCost = calculateBaselineCost();

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
      {/* Compact scenario heading strip */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 pb-5 border-b border-[#DCE2E0]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-[#1C2422]">
            Morning visit with Margaret
          </h1>
          <p className="mt-1.5 text-sm text-[#52605C]">
            Margaret, 82 · Mild-to-moderate memory confusion · In-memory session (no login)
          </p>
        </div>
        <p className="text-xs text-[#52605C] max-w-sm md:text-right leading-relaxed">
          Use no real personal information. Browser speech services and Gemini process data online.
        </p>
      </div>

      {apiKeyConfigured === false && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-[#F2D3A0] bg-[#FFFBEB] px-4 py-3 text-sm text-[#78350F]"
        >
          Server API key is not configured yet. Add <span className="font-mono">GEMINI_API_KEY</span>{' '}
          in <strong>Settings &gt; Secrets</strong> to talk with Margaret. The local phrase check
          still operates before any model call.
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-[#F3C6CE] bg-[#FFF5F6] px-4 py-3 flex items-center justify-between gap-4 text-sm text-[#9F1239]"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={onDismissError}
            className="text-xs font-medium underline underline-offset-2 shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Two-zone sandbox layout */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Interactive conversation stage */}
        <section
          aria-label="Conversation with Margaret"
          className="lg:col-span-8 bg-white border border-[#DCE2E0] rounded-xl flex flex-col min-h-[580px] lg:min-h-[650px]"
        >
          {/* Transcript area */}
          <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-6">
            {!session || isCreatingSession ? (
              <div className="h-full flex items-center justify-center py-20 text-sm text-[#52605C]">
                Preparing a new session with Margaret…
              </div>
            ) : session.messages.length === 0 && !session.paused ? (
              <div className="max-w-xl mx-auto py-8 sm:py-12">
                <div className="flex items-center gap-3.5">
                  <div
                    aria-hidden="true"
                    className="w-11 h-11 rounded-full bg-[#E9F2F0] text-[#1E5C54] font-display text-xl flex items-center justify-center shrink-0"
                  >
                    M
                  </div>
                  <div>
                    <div className="font-display text-xl text-[#1C2422]">Margaret</div>
                    <div className="text-xs text-[#52605C]">
                      Sitting by the window · Mid-morning
                    </div>
                  </div>
                </div>

                <p className="mt-5 text-[15px] text-[#3F4B48] leading-relaxed">
                  Margaret is sitting quietly near her garden window before breakfast. Greet her at
                  a calm pace, explain why you have stopped by, and ask before guiding her toward
                  getting ready. She may always refuse, regardless of trust level.
                </p>

                <div className="mt-7 pt-5 border-t border-[#E6EBE9]">
                  <p className="text-xs font-medium text-[#52605C] mb-3">
                    Try an opening line
                  </p>
                  <div className="space-y-2.5">
                    {STARTER_PROMPTS.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => handleSubmit(item.text)}
                        disabled={isSending}
                        className="w-full text-left px-4 py-3 rounded-lg bg-[#F7F8F7] hover:bg-[#EFF2F1] border border-[#E6EBE9] transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <div className="text-xs font-medium text-[#1E5C54]">{item.label}</div>
                        <div className="text-sm text-[#1C2422] mt-0.5 leading-snug">
                          “{item.text}”
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {session.messages.map((msg) => {
                  const isMargaret = msg.role === 'margaret';
                  if (isMargaret) {
                    const isSpeakingThis = speakingMessageId === msg.id;
                    return (
                      <article key={msg.id} className="flex items-start gap-3.5 max-w-2xl">
                        <div
                          aria-hidden="true"
                          className="w-9 h-9 rounded-full bg-[#E9F2F0] text-[#1E5C54] font-display text-base flex items-center justify-center shrink-0 mt-0.5"
                        >
                          M
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs text-[#52605C]">
                            <span className="font-display text-sm text-[#1C2422]">Margaret</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatTime(msg.timestamp)}
                            </span>
                            {canSynthesize && (
                              <>
                                <span aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => handleReplayMessage(msg.id, msg.text)}
                                  className="inline-flex items-center gap-1 text-[#1E5C54] hover:text-[#164741] font-medium cursor-pointer"
                                  aria-label={isSpeakingThis ? 'Stop speaking' : 'Listen to reply'}
                                >
                                  {isSpeakingThis ? (
                                    <>
                                      <Square className="w-3 h-3" aria-hidden="true" />
                                      Stop
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      Listen
                                    </>
                                  )}
                                </button>
                              </>
                            )}
                          </div>
                          <p className="mt-1.5 text-[15px] leading-relaxed text-[#1C2422] font-normal">
                            {msg.text}
                          </p>
                        </div>
                      </article>
                    );
                  }

                  const styleLabel =
                    msg.communicationStyle === 'respectful'
                      ? 'Respectful'
                      : msg.communicationStyle === 'rushed'
                      ? 'Rushed'
                      : msg.communicationStyle === 'neutral'
                      ? 'Neutral'
                      : msg.distressFlag || msg.uncertainFlag
                      ? 'Safety pause triggered'
                      : '';

                  const styleColor =
                    msg.communicationStyle === 'respectful'
                      ? 'text-[#1E5C54]'
                      : msg.communicationStyle === 'rushed'
                      ? 'text-[#92400E]'
                      : msg.distressFlag || msg.uncertainFlag
                      ? 'text-[#9F1239]'
                      : 'text-[#52605C]';

                  const deltaText =
                    typeof msg.trustDelta === 'number' && msg.trustDelta !== 0
                      ? msg.trustDelta > 0
                        ? `Trust +${msg.trustDelta} → ${msg.trustAfter}/10`
                        : `Trust ${msg.trustDelta} → ${msg.trustAfter}/10`
                      : typeof msg.trustAfter === 'number'
                      ? `Trust ${msg.trustAfter}/10`
                      : '';

                  return (
                    <article key={msg.id} className="flex justify-end">
                      <div className="max-w-xl w-full sm:w-auto text-right">
                        <div className="text-xs text-[#52605C] flex items-center justify-end gap-2">
                          <span>You</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatTime(msg.timestamp)}
                          </span>
                        </div>
                        <div className="mt-1.5 inline-block text-left rounded-xl bg-[#EFF2F1] px-4 py-3 text-[15px] leading-relaxed text-[#1C2422]">
                          {msg.text}
                        </div>
                        {(styleLabel || deltaText) && (
                          <div className={`mt-1.5 text-xs ${styleColor}`}>
                            <span>{styleLabel}</span>
                            {styleLabel && deltaText && <span aria-hidden="true"> · </span>}
                            {deltaText && <span className="font-mono tabular-nums">{deltaText}</span>}
                            {msg.styleReason && !msg.distressFlag && !msg.uncertainFlag && (
                              <span className="block text-[#52605C] mt-0.5 max-w-md ml-auto">
                                {msg.styleReason}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}

                {isSending && (
                  <div className="flex items-start gap-3.5 max-w-md text-sm text-[#52605C]">
                    <div
                      aria-hidden="true"
                      className="w-9 h-9 rounded-full bg-[#E9F2F0] text-[#1E5C54] font-display text-base flex items-center justify-center shrink-0"
                    >
                      M
                    </div>
                    <div className="pt-2">Margaret is responding…</div>
                  </div>
                )}

                {session.paused && (
                  <SessionPausedBanner
                    source={session.pauseSource}
                    reason={session.pauseReason}
                    hasTurns={traineeMessages.length > 0}
                    onViewFeedback={onOpenFeedback}
                    onNewSession={onNewSession}
                  />
                )}
              </>
            )}
            <div ref={transcriptEndRef} />
          </div>

          {/* Composer footer */}
          <div className="border-t border-[#DCE2E0] p-4 sm:p-5 bg-[#FAFBFB] rounded-b-xl">
            {speechError && (
              <p className="text-xs text-[#9F1239] mb-2" role="alert">
                {speechError}
              </p>
            )}
            {isListening && (
              <p className="text-xs text-[#1E5C54] font-medium mb-2">
                Listening via browser microphone — click stop or pause speaking when finished.
              </p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSubmit();
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
            >
              <div className="flex-1 min-w-0">
                <label htmlFor="trainee-message" className="sr-only">
                  Your message to Margaret
                </label>
                <textarea
                  id="trainee-message"
                  rows={2}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSubmit();
                    }
                  }}
                  disabled={!session || session.paused || isSending}
                  placeholder={
                    session?.paused
                      ? 'This session is paused. Start a new session to practice again.'
                      : 'Speak or write to Margaret… (Enter to send, Shift+Enter for new line)'
                  }
                  className="w-full resize-none rounded-lg border border-[#DCE2E0] bg-white px-3.5 py-2.5 text-sm text-[#1C2422] placeholder:text-[#74837E] disabled:bg-[#EFF2F1] disabled:text-[#74837E]"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleToggleListening}
                  disabled={!canRecognize || !session || session.paused || isSending}
                  title={
                    canRecognize
                      ? isListening
                        ? 'Stop listening'
                        : 'Speak your message'
                      : 'Voice input is not supported in this browser'
                  }
                  className={`inline-flex items-center justify-center gap-1.5 h-[44px] px-3.5 rounded-lg border text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    isListening
                      ? 'bg-[#9F1239] text-white border-[#9F1239]'
                      : 'bg-white text-[#1C2422] border-[#DCE2E0] hover:bg-[#EFF2F1]'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-4 h-4" aria-hidden="true" />
                      Stop
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" aria-hidden="true" />
                      Speak
                    </>
                  )}
                </button>

                <button
                  type="submit"
                  disabled={!draft.trim() || !session || session.paused || isSending}
                  className="inline-flex items-center justify-center gap-1.5 h-[44px] px-5 rounded-lg bg-[#1E5C54] hover:bg-[#164741] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  Send
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Right Zone: Control & Concept Deck */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Trust card */}
          <div className="bg-white border border-[#DCE2E0] rounded-xl p-5">
            <TrustGauge
              score={session?.trustScore ?? 4}
              history={session?.trustHistory ?? [{ turn: 0, score: 4, delta: 0 }]}
            />
          </div>

          {/* Session actions & voice controls */}
          <div className="bg-white border border-[#DCE2E0] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#1C2422]">Voice &amp; playback</h3>
              <button
                type="button"
                onClick={() => {
                  const next = !autoSpeak;
                  setAutoSpeak(next);
                  if (!next) stopSpeaking();
                }}
                disabled={!canSynthesize}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E5C54] hover:text-[#164741] disabled:opacity-50 cursor-pointer"
              >
                {autoSpeak && canSynthesize ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Auto-speak on
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                    Auto-speak off
                  </>
                )}
              </button>
            </div>

            {canSynthesize ? (
              <div className="space-y-3">
                {voices.length > 0 && (
                  <div>
                    <label
                      htmlFor="margaret-voice-select"
                      className="block text-xs text-[#52605C] mb-1"
                    >
                      Browser voice
                    </label>
                    <select
                      id="margaret-voice-select"
                      value={selectedVoiceURI}
                      onChange={(e) => setSelectedVoiceURI(e.target.value)}
                      className="w-full rounded-lg border border-[#DCE2E0] bg-white px-2.5 py-2 text-xs text-[#1C2422]"
                    >
                      {voices.map((voice) => (
                        <option key={voice.voiceURI} value={voice.voiceURI}>
                          {voice.name} ({voice.lang})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between text-xs text-[#52605C] mb-1">
                    <label htmlFor="speech-rate">Speaking pace</label>
                    <span className="font-mono tabular-nums text-[#1C2422]">
                      {speechRate.toFixed(2)}×
                    </span>
                  </div>
                  <input
                    id="speech-rate"
                    type="range"
                    min="0.7"
                    max="1.2"
                    step="0.02"
                    value={speechRate}
                    onChange={(e) => setSpeechRate(Number(e.target.value))}
                    className="w-full accent-[#1E5C54]"
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#52605C]">
                Browser speech synthesis is unavailable here; replies appear as text.
              </p>
            )}

            <div className="pt-3 border-t border-[#E6EBE9]">
              <button
                type="button"
                onClick={onOpenFeedback}
                disabled={traineeMessages.length === 0}
                className="w-full py-2.5 px-4 text-sm font-medium rounded-lg border border-[#1E5C54] text-[#1E5C54] hover:bg-[#E9F2F0] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {session?.feedback ? 'Review Session Feedback' : 'End & Get Feedback'}
              </button>
              {traineeMessages.length === 0 && (
                <p className="text-xs text-[#52605C] mt-1.5 text-center">
                  Send at least one message to score communication, consent, and dignity.
                </p>
              )}
            </div>
          </div>

          {/* Summary & Cost breakdown */}
          <div className="bg-white border border-[#DCE2E0] rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#1C2422]">Session overview</h3>
            <dl className="mt-3 divide-y divide-[#EEF2F0] text-sm">
              <div className="py-2 flex items-center justify-between">
                <dt className="text-[#52605C]">Safety state</dt>
                <dd
                  className={`font-medium ${
                    session?.paused ? 'text-[#9F1239]' : 'text-[#1E5C54]'
                  }`}
                >
                  {session?.paused ? 'Paused (locked)' : 'Active'}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-[#52605C]">Trainee turns</dt>
                <dd className="font-mono tabular-nums text-[#1C2422]">{traineeMessages.length}</dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-[#52605C]">Tone mix</dt>
                <dd className="font-mono tabular-nums text-xs text-[#1C2422]">
                  {respectfulCount} resp · {neutralCount} neut · {rushedCount} rush
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-[#52605C]">
                  Tokens {session?.tokensEstimated ? '(est.)' : ''}
                </dt>
                <dd className="font-mono tabular-nums text-xs text-[#1C2422]">
                  {(session?.totalInputTokens ?? 0).toLocaleString()} in /{' '}
                  {(session?.totalOutputTokens ?? 0).toLocaleString()} out
                </dd>
              </div>
              <div className="pt-2 flex items-center justify-between">
                <dt className="text-[#52605C]">Est. paid cost so far</dt>
                <dd className="font-mono tabular-nums text-[#1C2422]">
                  {formatUsd(liveCost.totalCostUsd, 4)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 pt-3 border-t border-[#E6EBE9] text-xs text-[#52605C] leading-relaxed">
              Full 12-turn + feedback estimate: {formatUsd(baselineCost.totalCostUsd, 4)} (about{' '}
              {formatUsd(baselineCost.totalCostUsd, 2)}/session at $0.30 / $2.50 per 1M tokens).
              Local phrase check runs before every model call.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
