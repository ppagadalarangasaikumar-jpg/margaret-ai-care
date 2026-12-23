import { ShieldAlert } from 'lucide-react';
import type { PauseSource } from '../types.ts';

interface SessionPausedBannerProps {
  source: PauseSource | null;
  reason: string | null;
  hasTurns: boolean;
  onViewFeedback: () => void;
  onNewSession: () => void;
}

const SOURCE_LABELS: Record<PauseSource, string> = {
  local_check: 'Local phrase check',
  model_distress: 'Model distress flag',
  model_uncertain: 'Model paused when unsure',
  blocked_response: 'Blocked model response',
};

export function SessionPausedBanner({
  source,
  reason,
  hasTurns,
  onViewFeedback,
  onNewSession,
}: SessionPausedBannerProps) {
  const triggerLabel = source ? SOURCE_LABELS[source] : 'Safety safeguard';

  return (
    <div
      role="alert"
      className="rounded-xl border border-[#F3C6CE] bg-[#FFF5F6] p-5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-[#9F1239] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-[#9F1239]">
            Session paused · {triggerLabel}
          </div>
          <h3 className="font-display text-lg font-medium text-[#1C2422] mt-1">
            This session cannot be resumed
          </h3>
          <p className="text-sm text-[#3F4B48] mt-1.5 leading-relaxed">
            {reason ||
              'A safety safeguard paused this practice conversation. As a precaution, paused sessions stay locked.'}
          </p>
          <p className="text-xs text-[#52605C] mt-2 leading-relaxed">
            Neither the local phrase check nor the model check is a diagnosis, and both can miss
            distress or pause wrongly. A trainer must remain available to debrief.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onNewSession}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1E5C54] hover:bg-[#164741] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start New Session
            </button>
            {hasTurns && (
              <button
                type="button"
                onClick={onViewFeedback}
                className="px-4 py-2 text-sm font-medium text-[#1C2422] bg-white border border-[#DCE2E0] hover:bg-[#EFF2F1] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                View Feedback
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
