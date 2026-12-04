export type Source = 'llm' | 'cache' | 'fallback';
export interface Meta {
  source: Source;
  attempts: number | null;
  durationMs: number | null;
  warnings: string[];
}

export interface DocumentOut {
  id: string;
  kind: 'CV' | 'JD';
  filename: string | null;
  charCount: number;
  preview: string;
  deduplicated?: boolean;
  warnings: string[];
}
export interface ExtractOut {
  documentId: string;
  kind: 'CV' | 'JD';
  profile: { name?: string; title?: string };
  meta: Meta;
}

export interface HaveItem {
  requirement: string;
  type: string;
  evidence: string;
  strength: 'strong' | 'partial';
}
export interface MissingItem {
  requirement: string;
  type: string;
  importance: 'required' | 'preferred';
  priority: 'high' | 'medium' | 'low';
  gapDetail: string;
}
export interface Analysis {
  analysisId: string;
  cvDocumentId: string;
  jdDocumentId: string;
  jdTitle: string;
  matchScore: number;
  summary: string;
  have: HaveItem[];
  missing: MissingItem[];
  experienceGap: { requiredYears: number | null; candidateYears: number | null };
  meta: Meta;
}

export interface RoadmapRequest {
  timeframeValue: number;
  timeframeUnit: 'weeks' | 'months';
  hoursPerWeek: number;
}
export interface Phase {
  slot: number;
  startWeek: number;
  endWeek: number;
  title: string;
  focusSkills: string[];
  objectives: string[];
  activities: string[];
  resources: { name: string; type: string }[];
  milestone: string;
}
export interface Roadmap {
  roadmapId: string;
  analysisId: string;
  timeframeWeeks: number;
  timeframeLabel: string;
  hoursPerWeek: number;
  phases: Phase[];
  finalOutcome: string;
  meta: Meta;
}

export interface RankedCandidate {
  rank: number;
  candidateId: string;
  name: string;
  finalScore: number;
  deterministicScore: number;
  llmScore: number | null;
  requiredMatched: number;
  requiredTotal: number;
  years: number | null;
  matchedRequired: string[];
  missingRequired: string[];
  strengths: string[];
  weaknesses: string[];
  summary: string;
}
export interface MatrixRow {
  requirement: string;
  importance: 'required' | 'preferred';
  teamGap: boolean;
  has: Record<string, boolean>;
}
export interface Evaluation {
  evaluationId: string;
  /** Needed for "Retry with AI"; the button is hidden when the backend does not send it. */
  jdDocumentId?: string;
  jdTitle: string;
  ranking: RankedCandidate[];
  matrix: MatrixRow[];
  recommendation: {
    candidateId: string;
    name: string;
    finalScore: number;
    reasoning: string;
    runnerUpId: string | null;
    whyNotRunnerUp: string[];
    risks: string[];
  };
  meta: Meta;
}

export interface GraphNode {
  id: string;
  type: 'job' | 'candidate' | 'skill' | 'domain';
  label: string;
  importance?: 'required' | 'preferred' | null;
  status?: 'covered' | 'gap' | 'extra';
  heldBy?: string[];
  domain?: string;
}
export interface GraphLink {
  source: string;
  target: string;
  type: string;
}
export interface SkillGraph {
  nodes: GraphNode[];
  links: GraphLink[];
  stats: { skills: number; required: number; gaps: number; domains: number; relations: number };
  meta: Meta;
}
export interface LlmHealth {
  status: 'ok' | 'unavailable' | 'misconfigured';
  model: string;
  latencyMs: number | null;
}

// ---- Optional accounts (/api/auth, /api/me)

export type UserRole = 'APPLICANT' | 'RECRUITER';

export interface AuthUser {
  /** Missing only in a session saved before roles existed, until it is refreshed. */
  role?: UserRole;
  id: string;
  email: string;
  name: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface ForgotPasswordResponse {
  message: string;
  /** Only in the local demo, which has no email server. */
  resetToken: string | null;
}

export interface HistoryEntry {
  kind: 'analysis' | 'evaluation';
  id: string;
  title: string;
  detail: string;
  score: number;
  createdAt: string;
}
