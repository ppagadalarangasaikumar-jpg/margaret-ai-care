import { RefreshCw } from 'lucide-react';
import type { FeedbackDimension, SessionState } from '../types.ts';
import { calculateCost, formatUsd } from '../lib/cost.ts';

interface FeedbackViewProps {
  session: SessionState | null;
  isGenerating: boolean;
  errorMessage: string | null;
  onGenerateFeedback: () => Promise<void>;
  onReturnToPractice: () => void;
  onNewSession: () => void;
}

function DimensionCard({ title, dimension }: { title: string; dimension: FeedbackDimension }) {
  const score = Math.max(0, Math.min(10, dimension.score));
  const tone =
    score >= 8
      ? { text: 'text-[#1E5C54]', bar: 'bg-[#1E5C54]', label: 'Strong' }
      : score >= 5
      ? { text: 'text-[#92400E]', bar: 'bg-[#B45309]', label: 'Developing' }
      : { text: 'text-[#9F1239]', bar: 'bg-[#BE123C]', label: 'Needs focus' };

  return (
    <section className="bg-white border border-[#DCE2E0] rounded-xl p-5 flex flex-col">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-medium text-[#1C2422]">{title}</h2>
          <p className={`text-xs font-medium mt-0.5 ${tone.text}`}>{tone.label}</p>
        </div>
        <div className={`font-mono text-3xl font-medium tabular-nums ${tone.text}`}>
          {score}
          <span className="text-sm font-normal text-[#52605C]"> / 10</span>
        </div>
      </div>

      <div
        role="meter"
        aria-label={`${title} score`}
        aria-valuemin={0}
        aria-valuemax={10}
        aria-valuenow={score}
        className="mt-3 h-2 w-full rounded-full bg-[#E6EBE9] overflow-hidden"
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
          style={{ width: `${score * 10}%` }}
        />
      </div>

      <p className="mt-4 text-sm text-[#3F4B48] leading-relaxed">{dimension.summary}</p>

      <dl className="mt-4 pt-4 border-t border-[#E6EBE9] space-y-3 text-sm">
        <div>
          <dt className="text-xs font-medium text-[#1E5C54]">What worked well</dt>
          <dd className="text-[#1C2422] mt-0.5 leading-relaxed">{dimension.strength}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[#92400E]">Focus for next time</dt>
          <dd className="text-[#1C2422] mt-0.5 leading-relaxed">{dimension.improvement}</dd>
        </div>
      </dl>
    </section>
  );
}

export function FeedbackView({
  session,
  isGenerating,
  errorMessage,
  onGenerateFeedback,
  onReturnToPractice,
  onNewSession,
}: FeedbackViewProps) {
  const traineeCount = session?.messages.filter((m) => m.role === 'trainee').length ?? 0;
  const feedback = session?.feedback ?? null;
  const sessionCost = calculateCost(session?.totalInputTokens ?? 0, session?.totalOutputTokens ?? 0);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-10">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 border-b border-[#DCE2E0]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-[#1C2422]">
            Session feedback
          </h1>
          <p className="mt-1.5 text-sm text-[#52605C]">
            Communication, consent, and dignity scored separately · {traineeCount}{' '}
            {traineeCount === 1 ? 'turn' : 'turns'} · Final trust {session?.trustScore ?? 4}/10
            {session?.paused ? ' · Session paused' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {traineeCount > 0 && (
            <button
              type="button"
              onClick={() => void onGenerateFeedback()}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E5C54] hover:bg-[#164741] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {isGenerating
                ? 'Evaluating…'
                : feedback
                ? 'Regenerate Feedback'
                : 'Generate Feedback'}
            </button>
          )}
          <button
            type="button"
            onClick={onReturnToPractice}
            className="px-4 py-2 text-sm font-medium text-[#1C2422] bg-white border border-[#DCE2E0] hover:bg-[#EFF2F1] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Back to Practice
          </button>
        </div>
      </div>

      <p className="mt-4 text-xs text-[#52605C] leading-relaxed">
        Scores and coaching notes are AI judgements for reflective practice, not formal assessment.
        A qualified trainer must review learner progress and remain available when sessions pause.
      </p>

      {errorMessage && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-[#F3C6CE] bg-[#FFF5F6] px-4 py-3 text-sm text-[#9F1239]"
        >
          {errorMessage}
        </div>
      )}

      {traineeCount === 0 ? (
        <div className="mt-8 bg-white border border-[#DCE2E0] rounded-xl p-10 text-center max-w-2xl mx-auto">
          <h2 className="font-display text-2xl font-normal text-[#1C2422]">
            No conversation to review yet
          </h2>
          <p className="mt-2 text-sm text-[#52605C] leading-relaxed">
            Have at least one exchange with Margaret in Practice, then return here to generate
            separate feedback on communication, consent, and dignity.
          </p>
          <button
            type="button"
            onClick={onReturnToPractice}
            className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-[#1E5C54] hover:bg-[#164741] rounded-lg transition-colors cursor-pointer"
          >
            Go to Practice
          </button>
        </div>
      ) : isGenerating && !feedback ? (
        <div className="mt-8 bg-white border border-[#DCE2E0] rounded-xl p-12 text-center">
          <p className="font-display text-xl text-[#1C2422]">
            Reviewing your conversation with Margaret…
          </p>
          <p className="mt-2 text-sm text-[#52605C]">
            Scoring communication, consent, and dignity separately with Gemini 3.5 Flash-Lite.
          </p>
        </div>
      ) : !feedback ? (
        <div className="mt-8 bg-white border border-[#DCE2E0] rounded-xl p-10 text-center max-w-2xl mx-auto">
          <h2 className="font-display text-2xl font-normal text-[#1C2422]">
            Ready to score this session
          </h2>
          <p className="mt-2 text-sm text-[#52605C] leading-relaxed">
            Feedback sends the full in-memory transcript ({traineeCount}{' '}
            {traineeCount === 1 ? 'trainee turn' : 'trainee turns'}) to Gemini 3.5 Flash-Lite and
            scores communication, consent, and dignity independently.
          </p>
          <button
            type="button"
            onClick={() => void onGenerateFeedback()}
            className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-[#1E5C54] hover:bg-[#164741] rounded-lg transition-colors cursor-pointer"
          >
            Generate Feedback
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Overall reflection */}
          <section className="bg-white border border-[#DCE2E0] rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="font-display text-xl font-medium text-[#1C2422]">Overall reflection</h2>
              <span className="text-xs font-mono tabular-nums text-[#52605C]">
                Feedback call: {feedback.inputTokens.toLocaleString()} in /{' '}
                {feedback.outputTokens.toLocaleString()} out · Session total{' '}
                {formatUsd(sessionCost.totalCostUsd, 4)}
                {session?.tokensEstimated ? ' (est.)' : ''}
              </span>
            </div>
            <p className="mt-2.5 text-[15px] text-[#3F4B48] leading-relaxed max-w-4xl">
              {feedback.overallSummary}
            </p>
          </section>

          {/* Separate 3-column rubric */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <DimensionCard title="Communication" dimension={feedback.communication} />
            <DimensionCard title="Consent" dimension={feedback.consent} />
            <DimensionCard title="Dignity" dimension={feedback.dignity} />
          </div>

          {/* Key moments & alternatives */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-[#DCE2E0] rounded-xl p-6">
              <h2 className="font-display text-xl font-medium text-[#1C2422]">Key moments</h2>
              {feedback.keyMoments.length === 0 ? (
                <p className="mt-3 text-sm text-[#52605C]">
                  No specific moments were flagged beyond the summary scores above.
                </p>
              ) : (
                <ol className="mt-4 divide-y divide-[#EEF2F0]">
                  {feedback.keyMoments.map((moment, idx) => {
                    const impactLabel =
                      moment.impact === 'positive'
                        ? 'Built trust'
                        : moment.impact === 'pause'
                        ? 'Safety pause'
                        : 'Worth adjusting';
                    const impactColor =
                      moment.impact === 'positive'
                        ? 'text-[#1E5C54]'
                        : moment.impact === 'pause'
                        ? 'text-[#9F1239]'
                        : 'text-[#92400E]';

                    return (
                      <li key={idx} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono tabular-nums text-[#52605C]">
                            Turn {moment.turnNumber}
                          </span>
                          <span aria-hidden="true" className="text-[#94A39E]">
                            ·
                          </span>
                          <span className={`font-medium ${impactColor}`}>{impactLabel}</span>
                        </div>
                        {moment.quote && (
                          <blockquote className="mt-1.5 text-sm text-[#1C2422] italic leading-relaxed">
                            “{moment.quote}”
                          </blockquote>
                        )}
                        <p className="mt-1.5 text-sm text-[#52605C] leading-relaxed">
                          {moment.coaching}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            <section className="bg-white border border-[#DCE2E0] rounded-xl p-6">
              <h2 className="font-display text-xl font-medium text-[#1C2422]">
                Suggested phrasings
              </h2>
              {feedback.suggestedAlternatives.length === 0 ? (
                <p className="mt-3 text-sm text-[#52605C]">
                  No alternative phrasings needed for this brief session.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[#EEF2F0]">
                  {feedback.suggestedAlternatives.map((alt, idx) => (
                    <div key={idx} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                      {alt.original && (
                        <p className="text-xs text-[#52605C]">
                          Instead of: <span className="text-[#3F4B48]">“{alt.original}”</span>
                        </p>
                      )}
                      <p className="text-sm font-medium text-[#1E5C54] leading-relaxed">
                        Try: “{alt.better}”
                      </p>
                      <p className="text-xs text-[#52605C] leading-relaxed">{alt.rationale}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#DCE2E0]">
            <p className="text-xs text-[#52605C]">
              Ready to try a different approach? Every new session resets trust to 4/10.
            </p>
            <button
              type="button"
              onClick={onNewSession}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1E5C54] hover:bg-[#164741] rounded-lg transition-colors cursor-pointer"
            >
              Start New Session
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
