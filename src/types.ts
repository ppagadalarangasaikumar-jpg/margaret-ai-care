export type CommunicationStyle = 'respectful' | 'neutral' | 'rushed';

export type PauseSource =
  | 'local_check'
  | 'model_distress'
  | 'model_uncertain'
  | 'blocked_response';

export interface SessionMessage {
  id: string;
  role: 'trainee' | 'margaret';
  text: string;
  timestamp: string;
  communicationStyle?: CommunicationStyle;
  styleReason?: string;
  trustDelta?: number;
  trustBefore?: number;
  trustAfter?: number;
  distressFlag?: boolean;
  uncertainFlag?: boolean;
  safetyNote?: string;
  inputTokens?: number;
  outputTokens?: number;
  tokensEstimated?: boolean;
}

export interface FeedbackDimension {
  score: number;
  summary: string;
  strength: string;
  improvement: string;
}

export interface FeedbackKeyMoment {
  turnNumber: number;
  quote: string;
  impact: 'positive' | 'caution' | 'pause';
  coaching: string;
}

export interface SuggestedAlternative {
  original: string;
  better: string;
  rationale: string;
}

export interface SessionFeedback {
  generatedAt: string;
  communication: FeedbackDimension;
  consent: FeedbackDimension;
  dignity: FeedbackDimension;
  overallSummary: string;
  keyMoments: FeedbackKeyMoment[];
  suggestedAlternatives: SuggestedAlternative[];
  inputTokens: number;
  outputTokens: number;
  tokensEstimated: boolean;
}

export interface SessionState {
  id: string;
  createdAt: string;
  updatedAt: string;
  trustScore: number;
  trustHistory: Array<{ turn: number; score: number; delta: number; style?: CommunicationStyle }>;
  paused: boolean;
  pauseReason: string | null;
  pauseSource: PauseSource | null;
  pausedAt: string | null;
  messages: SessionMessage[];
  totalInputTokens: number;
  totalOutputTokens: number;
  tokensEstimated: boolean;
  feedback: SessionFeedback | null;
  model: string;
}

export interface HealthStatus {
  ok: boolean;
  apiKeyConfigured: boolean;
  model: string;
}
