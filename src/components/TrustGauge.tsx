import type { CommunicationStyle } from '../types.ts';

interface TrustGaugeProps {
  score: number;
  history: Array<{ turn: number; score: number; delta: number; style?: CommunicationStyle }>;
}

function describeTrust(score: number): string {
  if (score <= 2) return 'Very wary';
  if (score <= 4) return 'Cautious';
  if (score <= 7) return 'Warming up';
  return 'Comfortable';
}

export function TrustGauge({ score, history }: TrustGaugeProps) {
  const clamped = Math.max(0, Math.min(10, score));
  const label = describeTrust(clamped);

  const chartWidth = 280;
  const chartHeight = 76;
  const padX = 12;
  const padY = 10;
  const usableW = chartWidth - padX * 2;
  const usableH = chartHeight - padY * 2;
  const maxTurn = Math.max(4, history.length - 1);

  const points = history.map((pt, idx) => {
    const x = padX + (idx / maxTurn) * usableW;
    const y = padY + ((10 - pt.score) / 10) * usableH;
    return { x, y, ...pt };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const scoreColor =
    clamped <= 2
      ? 'text-[#9F1239]'
      : clamped <= 4
      ? 'text-[#92400E]'
      : 'text-[#1E5C54]';

  const notchActiveColor =
    clamped <= 2
      ? 'bg-[#BE123C]'
      : clamped <= 4
      ? 'bg-[#B45309]'
      : 'bg-[#1E5C54]';

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#1C2422]">Trust level</h3>
          <p className="text-xs text-[#52605C] mt-0.5">
            {label} · Starts at 4 · Respectful +1 · Rushed −2
          </p>
        </div>
        <div className={`font-mono text-2xl font-medium tabular-nums shrink-0 ${scoreColor}`}>
          {clamped}
          <span className="text-sm text-[#52605C] font-normal"> / 10</span>
        </div>
      </div>

      <div
        role="meter"
        aria-label="Margaret's trust level"
        aria-valuemin={0}
        aria-valuemax={10}
        aria-valuenow={clamped}
        className="mt-3 grid grid-cols-11 gap-1"
      >
        {Array.from({ length: 11 }, (_, idx) => {
          const filled = idx <= clamped;
          return (
            <div
              key={idx}
              className={`h-2.5 rounded-sm transition-colors duration-200 ${
                filled ? notchActiveColor : 'bg-[#E3E8E6]'
              }`}
              title={`Level ${idx}`}
            />
          );
        })}
      </div>

      <div className="mt-1.5 flex justify-between text-[11px] font-mono tabular-nums text-[#52605C]">
        <span>0</span>
        <span>4 start</span>
        <span>10</span>
      </div>

      <div className="mt-4 pt-3 border-t border-[#E6EBE9]">
        <div className="flex items-center justify-between text-xs text-[#52605C] mb-1.5">
          <span>Trajectory across turns</span>
          <span className="font-mono tabular-nums">
            {Math.max(0, history.length - 1)} {history.length - 1 === 1 ? 'turn' : 'turns'}
          </span>
        </div>
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full h-[76px] overflow-visible"
          role="img"
          aria-label={`Trust score trajectory starting at 4 and currently at ${clamped}`}
        >
          {/* Baseline reference lines */}
          {[0, 4, 10].map((val) => {
            const y = padY + ((10 - val) / 10) * usableH;
            return (
              <line
                key={val}
                x1={padX}
                x2={chartWidth - padX}
                y1={y}
                y2={y}
                stroke={val === 4 ? '#BCC7C3' : '#E6EBE9'}
                strokeWidth="1"
                strokeDasharray={val === 4 ? '3 3' : undefined}
              />
            );
          })}

          {points.length > 1 && (
            <polyline
              fill="none"
              stroke="#1E5C54"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={polyline}
            />
          )}

          {points.map((pt, idx) => {
            const fill =
              pt.style === 'rushed'
                ? '#B45309'
                : pt.style === 'respectful'
                ? '#1E5C54'
                : '#52605C';
            return (
              <circle
                key={`${pt.turn}-${idx}`}
                cx={pt.x}
                cy={pt.y}
                r={idx === points.length - 1 ? 4.5 : 3}
                fill={fill}
                stroke="#FFFFFF"
                strokeWidth="1.5"
              >
                <title>
                  Turn {pt.turn}: Trust {pt.score}/10
                  {pt.delta !== 0 ? ` (${pt.delta > 0 ? `+${pt.delta}` : pt.delta})` : ''}
                </title>
              </circle>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
