import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { COST_ASSUMPTIONS, calculateBaselineCost, formatUsd } from '../lib/cost.ts';

export function DesignNoteView() {
  const [turns, setTurns] = useState<number>(COST_ASSUMPTIONS.turnsPerSession);
  const [sessions, setSessions] = useState<number>(1);
  const [avgInTokens, setAvgInTokens] = useState<number>(COST_ASSUMPTIONS.avgTurnInputTokens);
  const [avgOutTokens, setAvgOutTokens] = useState<number>(COST_ASSUMPTIONS.avgTurnOutputTokens);

  const singleSession = calculateBaselineCost({
    turns,
    avgTurnInputTokens: avgInTokens,
    avgTurnOutputTokens: avgOutTokens,
    sessions: 1,
  });

  const cohortTotal = calculateBaselineCost({
    turns,
    avgTurnInputTokens: avgInTokens,
    avgTurnOutputTokens: avgOutTokens,
    sessions,
  });

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-10 space-y-10">
      <header className="pb-6 border-b border-[#DCE2E0] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-[#1C2422]">
            Margaret: design note
          </h1>
          <p className="mt-1.5 text-sm text-[#52605C]">
            Architecture, memory, safety boundaries, December 2026 cost assumptions, and roadmap.
          </p>
        </div>

        <a
          href="/assets/aistudio/Design_Note_24677302.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#1E5C54] bg-white border border-[#DCE2E0] hover:bg-[#EFF2F1] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Open source PDF
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </header>

      {/* Section 1 */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-normal text-[#1C2422]">
          01. Architecture and design choices
        </h2>
        <p className="text-[15px] text-[#3F4B48] leading-relaxed max-w-3xl">
          The browser uses plain web APIs including the Web Speech API for voice input and spoken
          replies. It calls a server-side REST API (Express in this web runtime, matching the design
          note&apos;s Flask REST architecture), which keeps the API key on the server and calls{' '}
          <strong className="font-medium text-[#1C2422]">Gemini 3.5 Flash-Lite</strong>. One model
          call per turn returns distress status, uncertainty flag, communication style, and
          Margaret&apos;s reply as structured JSON.
        </p>

        <div className="bg-white border border-[#DCE2E0] rounded-xl p-5 sm:p-6 overflow-x-auto">
          <svg
            viewBox="0 0 820 130"
            className="w-full min-w-[640px] h-auto"
            role="img"
            aria-label="Request flow from Browser with Web Speech API to Server REST API, Local Phrase Check, Gemini 3.5 Flash-Lite JSON response, and In-memory session store"
          >
            <defs>
              <marker
                id="arrow-spruce"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#1E5C54" />
              </marker>
            </defs>

            {/* Box 1 */}
            <rect x="8" y="24" width="146" height="72" rx="10" fill="#F7F8F7" stroke="#DCE2E0" />
            <text x="81" y="54" textAnchor="middle" fontSize="13" fontWeight="600" fill="#1C2422">
              Browser UI
            </text>
            <text x="81" y="74" textAnchor="middle" fontSize="11" fill="#52605C">
              Web Speech API
            </text>

            {/* Arrow 1 */}
            <line
              x1="154"
              y1="60"
              x2="188"
              y2="60"
              stroke="#1E5C54"
              strokeWidth="1.5"
              markerEnd="url(#arrow-spruce)"
            />

            {/* Box 2 */}
            <rect x="190" y="24" width="146" height="72" rx="10" fill="#F7F8F7" stroke="#DCE2E0" />
            <text x="263" y="54" textAnchor="middle" fontSize="13" fontWeight="600" fill="#1C2422">
              Server REST API
            </text>
            <text x="263" y="74" textAnchor="middle" fontSize="11" fill="#52605C">
              API key stays server-side
            </text>

            {/* Arrow 2 */}
            <line
              x1="336"
              y1="60"
              x2="370"
              y2="60"
              stroke="#1E5C54"
              strokeWidth="1.5"
              markerEnd="url(#arrow-spruce)"
            />

            {/* Box 3 */}
            <rect x="372" y="24" width="140" height="72" rx="10" fill="#FFF5F6" stroke="#F3C6CE" />
            <text x="442" y="54" textAnchor="middle" fontSize="13" fontWeight="600" fill="#9F1239">
              Local phrase check
            </text>
            <text x="442" y="74" textAnchor="middle" fontSize="11" fill="#6B303A">
              Runs before any AI call
            </text>

            {/* Arrow 3 */}
            <line
              x1="512"
              y1="60"
              x2="546"
              y2="60"
              stroke="#1E5C54"
              strokeWidth="1.5"
              markerEnd="url(#arrow-spruce)"
            />

            {/* Box 4 */}
            <rect x="548" y="24" width="150" height="72" rx="10" fill="#E9F2F0" stroke="#B6D3CE" />
            <text x="623" y="52" textAnchor="middle" fontSize="13" fontWeight="600" fill="#164741">
              Gemini 3.5 Flash-Lite
            </text>
            <text x="623" y="72" textAnchor="middle" fontSize="11" fill="#1E5C54">
              1 JSON call per turn
            </text>

            {/* Arrow 4 */}
            <line
              x1="698"
              y1="60"
              x2="722"
              y2="60"
              stroke="#1E5C54"
              strokeWidth="1.5"
              markerEnd="url(#arrow-spruce)"
            />

            {/* Box 5 */}
            <rect x="724" y="24" width="88" height="72" rx="10" fill="#F7F8F7" stroke="#DCE2E0" />
            <text x="768" y="54" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1C2422">
              Memory
            </text>
            <text x="768" y="74" textAnchor="middle" fontSize="10.5" fill="#52605C">
              Lost on restart
            </text>

            <text x="410" y="118" textAnchor="middle" fontSize="11" fill="#52605C">
              Blocked model responses, distress flags, or uncertainty immediately pause the session without resuming.
            </text>
          </svg>
        </div>
      </section>

      {/* Section 2 */}
      <section className="space-y-3 pt-6 border-t border-[#DCE2E0]">
        <h2 className="font-display text-2xl font-normal text-[#1C2422]">
          02. Memory and behaviour adaptation
        </h2>
        <p className="text-[15px] text-[#3F4B48] leading-relaxed max-w-3xl">
          The server keeps each session&apos;s full conversation in memory and sends it with every
          turn. A trust score starts at <span className="font-mono tabular-nums">4</span> (range{' '}
          <span className="font-mono tabular-nums">0–10</span>): rushed messages subtract{' '}
          <span className="font-mono tabular-nums">2</span>, respectful messages add{' '}
          <span className="font-mono tabular-nums">1</span>, and neutral statements leave it
          unchanged. The current score is written into Margaret&apos;s system prompt each turn. She
          is explicitly instructed never to give in to pressure and may always refuse. End-of-session
          feedback scores communication, consent, and dignity separately.
        </p>
      </section>

      {/* Section 3 */}
      <section className="space-y-3 pt-6 border-t border-[#DCE2E0]">
        <h2 className="font-display text-2xl font-normal text-[#1C2422]">
          03. Safety and limitations
        </h2>
        <div className="bg-white border border-[#DCE2E0] rounded-xl divide-y divide-[#EEF2F0]">
          <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <h3 className="text-sm font-semibold text-[#1C2422]">Irreversible pauses</h3>
            <p className="sm:col-span-2 text-sm text-[#3F4B48] leading-relaxed">
              A local phrase check runs before any AI call. The model also flags distress and is
              instructed to pause when unsure. Blocked or unverified model responses pause too. A
              paused session cannot be resumed.
            </p>
          </div>
          <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <h3 className="text-sm font-semibold text-[#1C2422]">Not a diagnosis or exam</h3>
            <p className="sm:col-span-2 text-sm text-[#3F4B48] leading-relaxed">
              Neither the local phrase check nor the model check is a clinical diagnosis, and both
              can miss distress or pause wrongly. A qualified trainer must remain available. Scores
              are AI judgements, not formal assessment.
            </p>
          </div>
          <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <h3 className="text-sm font-semibold text-[#1C2422]">Data &amp; privacy</h3>
            <p className="sm:col-span-2 text-sm text-[#3F4B48] leading-relaxed">
              Sessions are stored only in server memory and lost on restart; there is no login, so
              treat this as a local training prototype. Browser speech services and Gemini process
              data online, and Google may use free-tier content to improve its products, so use no
              real personal information.
            </p>
          </div>
        </div>
      </section>

      {/* Section 4: Interactive Cost Estimator */}
      <section className="space-y-4 pt-6 border-t border-[#DCE2E0]">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
          <h2 className="font-display text-2xl font-normal text-[#1C2422]">
            04. Estimated cost per session
          </h2>
          <button
            type="button"
            onClick={() => {
              setTurns(COST_ASSUMPTIONS.turnsPerSession);
              setSessions(1);
              setAvgInTokens(COST_ASSUMPTIONS.avgTurnInputTokens);
              setAvgOutTokens(COST_ASSUMPTIONS.avgTurnOutputTokens);
            }}
            className="text-xs font-medium text-[#1E5C54] hover:underline self-start sm:self-auto cursor-pointer"
          >
            Reset to PDF assumptions
          </button>
        </div>

        <p className="text-sm text-[#52605C] leading-relaxed max-w-3xl">
          Paid rates checked December 2026:{' '}
          <span className="font-mono tabular-nums">$0.30</span> per 1M input tokens and{' '}
          <span className="font-mono tabular-nums">$2.50</span> per 1M output tokens. Browser speech
          adds no API charge. Free tier costs nothing within rate limits. Hosting is excluded.
        </p>

        <div className="bg-white border border-[#DCE2E0] rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-5">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="est-turns" className="text-[#3F4B48] font-medium">
                  Conversation turns per session
                </label>
                <span className="font-mono tabular-nums text-[#1C2422]">{turns} turns</span>
              </div>
              <input
                id="est-turns"
                type="range"
                min="1"
                max="30"
                step="1"
                value={turns}
                onChange={(e) => setTurns(Number(e.target.value))}
                className="w-full accent-[#1E5C54]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="est-in" className="text-[#3F4B48] font-medium">
                  Avg. input tokens per turn
                </label>
                <span className="font-mono tabular-nums text-[#1C2422]">
                  {avgInTokens.toLocaleString()} tokens
                </span>
              </div>
              <input
                id="est-in"
                type="range"
                min="400"
                max="4000"
                step="100"
                value={avgInTokens}
                onChange={(e) => setAvgInTokens(Number(e.target.value))}
                className="w-full accent-[#1E5C54]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="est-out" className="text-[#3F4B48] font-medium">
                  Avg. output tokens per turn
                </label>
                <span className="font-mono tabular-nums text-[#1C2422]">
                  {avgOutTokens.toLocaleString()} tokens
                </span>
              </div>
              <input
                id="est-out"
                type="range"
                min="50"
                max="500"
                step="10"
                value={avgOutTokens}
                onChange={(e) => setAvgOutTokens(Number(e.target.value))}
                className="w-full accent-[#1E5C54]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="est-sessions" className="text-[#3F4B48] font-medium">
                  Number of trainee sessions
                </label>
                <span className="font-mono tabular-nums text-[#1C2422]">
                  {sessions.toLocaleString()} {sessions === 1 ? 'session' : 'sessions'}
                </span>
              </div>
              <input
                id="est-sessions"
                type="range"
                min="1"
                max="500"
                step="1"
                value={sessions}
                onChange={(e) => setSessions(Number(e.target.value))}
                className="w-full accent-[#1E5C54]"
              />
            </div>
          </div>

          <div className="lg:col-span-5 lg:pl-8 lg:border-l border-[#E6EBE9] flex flex-col justify-between">
            <dl className="divide-y divide-[#EEF2F0] text-sm">
              <div className="pb-2.5 flex justify-between">
                <dt className="text-[#52605C]">Input tokens / session</dt>
                <dd className="font-mono tabular-nums text-[#1C2422]">
                  {singleSession.totalInputTokens.toLocaleString()}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#52605C]">Output tokens / session</dt>
                <dd className="font-mono tabular-nums text-[#1C2422]">
                  {singleSession.totalOutputTokens.toLocaleString()}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#52605C]">Input cost ($0.30 / 1M)</dt>
                <dd className="font-mono tabular-nums text-[#1C2422]">
                  {formatUsd(singleSession.inputCostUsd, 4)}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#52605C]">Output cost ($2.50 / 1M)</dt>
                <dd className="font-mono tabular-nums text-[#1C2422]">
                  {formatUsd(singleSession.outputCostUsd, 4)}
                </dd>
              </div>
              <div className="pt-3 flex items-baseline justify-between">
                <dt className="font-medium text-[#1C2422]">Per session total</dt>
                <dd className="font-mono text-xl font-medium tabular-nums text-[#1E5C54]">
                  {formatUsd(singleSession.totalCostUsd, 4)}
                </dd>
              </div>
            </dl>

            <div className="mt-5 pt-4 border-t border-[#DCE2E0] flex items-baseline justify-between">
              <span className="text-sm text-[#52605C]">
                Total for {sessions.toLocaleString()} {sessions === 1 ? 'session' : 'sessions'}
              </span>
              <span className="font-mono text-2xl font-medium tabular-nums text-[#1C2422]">
                {formatUsd(cohortTotal.totalCostUsd, cohortTotal.totalCostUsd >= 0.01 ? 2 : 4)}
              </span>
            </div>
            <p className="text-xs text-[#52605C] mt-1.5">
              Includes feedback at {COST_ASSUMPTIONS.feedbackInputTokens.toLocaleString()} input /{' '}
              {COST_ASSUMPTIONS.feedbackOutputTokens.toLocaleString()} output tokens per session.
            </p>
          </div>
        </div>
      </section>

      {/* Section 5 */}
      <section className="space-y-3 pt-6 border-t border-[#DCE2E0]">
        <h2 className="font-display text-2xl font-normal text-[#1C2422]">
          05. Future improvements
        </h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3 text-sm text-[#3F4B48]">
          <li className="pt-2 border-t border-[#E6EBE9]">Trainer dashboard and live alerts</li>
          <li className="pt-2 border-t border-[#E6EBE9]">More residents and care scenarios</li>
          <li className="pt-2 border-t border-[#E6EBE9]">
            Tested distress detection across multiple languages
          </li>
          <li className="pt-2 border-t border-[#E6EBE9]">Consistent server-side voices</li>
          <li className="pt-2 border-t border-[#E6EBE9]">
            Feedback calibrated against trainer scoring
          </li>
        </ul>
      </section>
    </main>
  );
}
