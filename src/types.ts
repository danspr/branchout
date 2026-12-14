export type TopView = 'home' | 'idea' | 'profiles' | 'settings';
export type IdeaDetailTab = 'mindmap' | 'validation' | 'canvas' | 'chat';
export type ActiveTab = TopView | IdeaDetailTab;

export type UserRole = 'admin' | 'user';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  createdAt: string;
}

export interface AdminUserSummary extends AuthUser {
  profileCount: number;
  ideaCount: number;
}

export type AiProviderMode = 'gemini' | '9router';

export interface MaskedAiSystemConfig {
  provider: AiProviderMode;
  geminiModel: string;
  hasDbGeminiApiKey: boolean;
  hasEnvGeminiApiKey: boolean;
  geminiApiKeyPreview: string;
  nineRouterBaseUrl: string;
  nineRouterModel: string;
  hasDbNineRouterApiKey: boolean;
  hasEnvNineRouterApiKey: boolean;
  nineRouterApiKeyPreview: string;
  updatedAt: string;
}

export interface PublicAiStatus {
  provider: AiProviderMode;
  model: string;
  configured: boolean;
}


export type NodeCategory =
  | 'core'
  | 'strategy'
  | 'channel'
  | 'monetization'
  | 'risk'
  | 'pivot'
  | 'skill_leverage';

export type UserPreference = 'unmarked' | 'works' | 'pivot' | 'not_viable';

export type RequiredSkillCategory =
  | 'Technical'
  | 'Sales & Growth'
  | 'Operations'
  | 'Domain & Compliance'
  | 'Finance & Strategy';

export interface RequiredSkillItem {
  id: string;
  skill: string;
  category: RequiredSkillCategory;
  importance: 'Critical' | 'Important' | 'Nice to Have';
  whyNeeded: string;
  matchedWithProfile: boolean;
  userCompleted: boolean;
}

export interface FounderProfile {
  skills: string[];
  experience: string;
  passion: string;
  constraints: string;
  updatedAt: string;
}

export interface NamedFounderProfile extends FounderProfile {
  id: string;
  name: string;
  roleLabel: string;
  isDefault: boolean;
  createdAt: string;
}

export interface IdeaProfileContext {
  mode: 'single' | 'combine_all' | 'custom';
  selectedProfileIds: string[];
  label: string;
}

export type AppLanguage = 'en' | 'id';

export interface AppPreferences {
  language: AppLanguage;
  defaultAutoExpand: boolean;
  defaultProfileMode: 'single' | 'combine_all';
  defaultMobileMapView: 'canvas' | 'list';
  strictConstraintsInAi: boolean;
  compactHistoryCards: boolean;
}

export interface MindMapNode {
  id: string;
  parentId: string | null;
  label: string;
  details: string;
  category: NodeCategory;
  x: number;
  y: number;
  aiGenerated?: boolean;
}

export interface MindMapEdge {
  id: string;
  sourceId: string;
  targetId: string;
}

export type QuestionCategory = 'skill_fit' | 'market' | 'execution' | 'unit_economics' | 'risk';

export interface ValidationQuestion {
  id: string;
  question: string;
  rationale: string;
  category: QuestionCategory;
  suggestedOptions: string[];
  answer: string;
}

export type VerdictType = 'WORKS' | 'NEEDS_PIVOT' | 'DOES_NOT_WORK';

export interface ValidationReport {
  verdict: VerdictType;
  verdictHeadline: string;
  overallScore: number;
  skillFitScore: number;
  marketViabilityScore: number;
  executionReadinessScore: number;
  executiveSummary: string;
  skillAlignmentAnalysis: {
    matchingStrengths: string[];
    criticalGaps: string[];
    passionSustainability: string;
    founderAdvantageSummary: string;
  };
  riskAnalysis: {
    risk: string;
    severity: 'High' | 'Medium' | 'Low';
    mitigation: string;
  }[];
  actionableNextSteps: {
    step: string;
    timeframe: string;
    expectedOutcome: string;
  }[];
  pivotRecommendations: string[];
  generatedAt: string;
}

export interface LeanCanvasModel {
  problem: string[];
  customerSegments: string[];
  uniqueValueProposition: string;
  solution: string[];
  channels: string[];
  revenueStreams: string[];
  costStructure: string[];
  keyMetrics: string[];
  unfairAdvantage: string;
  strategicDirectionSummary: string;
  generatedAt: string;
}

export interface IdeaChatSuggestedBranch {
  label: string;
  details: string;
  category: Exclude<NodeCategory, 'core'>;
}

export interface IdeaChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  suggestedBranches?: IdeaChatSuggestedBranch[];
  createdAt: string;
}

export interface IdeaRecord {
  id: string;
  title: string;
  summary: string;
  targetMarket: string;
  createdAt: string;
  updatedAt: string;
  userPreference: UserPreference;
  userNotes: string;
  profileContext?: IdeaProfileContext | null;
  requiredSkills: RequiredSkillItem[];
  mindMap: {
    nodes: MindMapNode[];
    edges: MindMapEdge[];
  };
  qaSession: {
    questions: ValidationQuestion[];
  };
  validationReport: ValidationReport | null;
  leanCanvas: LeanCanvasModel | null;
  chatHistory?: IdeaChatMessage[];
}
