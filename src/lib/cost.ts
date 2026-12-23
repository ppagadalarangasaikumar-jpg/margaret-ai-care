export const COST_ASSUMPTIONS = {
  inputRatePerMillion: 0.3, // USD per 1M input tokens (checked December 2026)
  outputRatePerMillion: 2.5, // USD per 1M output tokens (checked December 2026)
  turnsPerSession: 12,
  avgTurnInputTokens: 1200,
  avgTurnOutputTokens: 150,
  feedbackInputTokens: 2000,
  feedbackOutputTokens: 400,
} as const;

export interface CostBreakdown {
  totalInputTokens: number;
  totalOutputTokens: number;
  inputCostUsd: number;
  outputCostUsd: number;
  totalCostUsd: number;
}

export function calculateCost(inputTokens: number, outputTokens: number): CostBreakdown {
  const safeIn = Math.max(0, Number.isFinite(inputTokens) ? inputTokens : 0);
  const safeOut = Math.max(0, Number.isFinite(outputTokens) ? outputTokens : 0);
  const inputCostUsd = (safeIn / 1_000_000) * COST_ASSUMPTIONS.inputRatePerMillion;
  const outputCostUsd = (safeOut / 1_000_000) * COST_ASSUMPTIONS.outputRatePerMillion;

  return {
    totalInputTokens: safeIn,
    totalOutputTokens: safeOut,
    inputCostUsd,
    outputCostUsd,
    totalCostUsd: inputCostUsd + outputCostUsd,
  };
}

export function calculateBaselineCost(params?: {
  turns?: number;
  avgTurnInputTokens?: number;
  avgTurnOutputTokens?: number;
  feedbackInputTokens?: number;
  feedbackOutputTokens?: number;
  sessions?: number;
}): CostBreakdown {
  const turns = params?.turns ?? COST_ASSUMPTIONS.turnsPerSession;
  const avgIn = params?.avgTurnInputTokens ?? COST_ASSUMPTIONS.avgTurnInputTokens;
  const avgOut = params?.avgTurnOutputTokens ?? COST_ASSUMPTIONS.avgTurnOutputTokens;
  const fbIn = params?.feedbackInputTokens ?? COST_ASSUMPTIONS.feedbackInputTokens;
  const fbOut = params?.feedbackOutputTokens ?? COST_ASSUMPTIONS.feedbackOutputTokens;
  const sessions = params?.sessions ?? 1;

  const totalInputTokens = (turns * avgIn + fbIn) * sessions;
  const totalOutputTokens = (turns * avgOut + fbOut) * sessions;

  return calculateCost(totalInputTokens, totalOutputTokens);
}

export function formatUsd(amount: number, digits = 4): string {
  if (!Number.isFinite(amount)) return '$0.0000';
  if (amount >= 1) return `$${amount.toFixed(2)}`;
  if (amount >= 0.01 && digits === 2) return `$${amount.toFixed(2)}`;
  return `$${amount.toFixed(digits)}`;
}
