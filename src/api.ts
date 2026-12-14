import { loadCachedLanguage } from './storage';
import type {
  AdminUserSummary,
  AiProviderMode,
  AppLanguage,
  AppPreferences,
  AuthUser,
  FounderProfile,
  IdeaChatMessage,
  IdeaChatSuggestedBranch,
  IdeaRecord,
  LeanCanvasModel,
  MaskedAiSystemConfig,
  MindMapNode,
  NamedFounderProfile,
  NodeCategory,
  PublicAiStatus,
  QuestionCategory,
  RequiredSkillCategory,
  RequiredSkillItem,
  UserRole,
  ValidationQuestion,
  ValidationReport,
} from './types';

const AUTH_TOKEN_KEY = 'branchout_session_token_v1';

function loadStoredToken(): string | null {
  try {
    const val = localStorage.getItem(AUTH_TOKEN_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

let memoryAuthToken: string | null = loadStoredToken();

export function setAuthToken(token: string | null) {
  memoryAuthToken = token;
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors in restricted environments
  }
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }

  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data?.error || `Request failed with status ${res.status}`, res.status);
  }
  return data as T;
}

// ==================== Authentication APIs ====================

export async function fetchBootstrapStatus(): Promise<{
  hasAdmin: boolean;
  userCount: number;
}> {
  return requestJson('/api/auth/bootstrap-status', { method: 'GET' });
}

export async function setupFirstAdmin(params: {
  name: string;
  username: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  return requestJson('/api/auth/setup-admin', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function loginAccount(params: {
  username: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  return requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function logoutAccount(): Promise<void> {
  await requestJson('/api/auth/logout', { method: 'POST' });
}

export async function fetchCurrentUser(): Promise<{
  user: AuthUser;
  aiStatus?: PublicAiStatus;
}> {
  return requestJson('/api/auth/me', { method: 'GET' });
}

// ==================== Local Admin: User & AI Configuration APIs ====================

export async function fetchAdminUsers(): Promise<{ users: AdminUserSummary[] }> {
  return requestJson('/api/admin/users', { method: 'GET' });
}

export async function createAdminUser(params: {
  name: string;
  username: string;
  password: string;
  role: UserRole;
}): Promise<{ user: AdminUserSummary }> {
  return requestJson('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function updateAdminUser(
  userId: string,
  params: {
    name?: string;
    role?: UserRole;
    password?: string;
  }
): Promise<{ user: AdminUserSummary }> {
  return requestJson(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PUT',
    body: JSON.stringify(params),
  });
}

export async function deleteAdminUser(userId: string): Promise<{ deleted: boolean }> {
  return requestJson(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  });
}

export async function fetchAdminAiSettings(): Promise<{
  config: MaskedAiSystemConfig;
  publicStatus: PublicAiStatus;
}> {
  return requestJson('/api/admin/ai-settings', { method: 'GET' });
}

export async function saveAdminAiSettings(params: {
  provider?: AiProviderMode;
  geminiApiKey?: string;
  clearGeminiApiKey?: boolean;
  geminiModel?: string;
  nineRouterBaseUrl?: string;
  nineRouterApiKey?: string;
  clearNineRouterApiKey?: boolean;
  nineRouterModel?: string;
}): Promise<{
  config: MaskedAiSystemConfig;
  publicStatus: PublicAiStatus;
}> {
  return requestJson('/api/admin/ai-settings', {
    method: 'PUT',
    body: JSON.stringify(params),
  });
}

export async function testAdminAiSettings(params: {
  provider: AiProviderMode;
  geminiApiKey?: string;
  geminiModel?: string;
  nineRouterBaseUrl?: string;
  nineRouterApiKey?: string;
  nineRouterModel?: string;
  verifyCompletion?: boolean;
}): Promise<{
  ok: boolean;
  provider: AiProviderMode;
  baseUrl?: string;
  models?: string[];
  model?: string;
  sample?: string;
  completionOk?: boolean;
  completionError?: string;
}> {
  return requestJson('/api/admin/ai-settings/test', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

// ==================== SQLite Workspace Persistence ====================

export async function fetchWorkspace(): Promise<{
  founderProfiles: NamedFounderProfile[];
  founderProfile: FounderProfile;
  appPreferences: AppPreferences;
  ideas: IdeaRecord[];
  activeIdeaId: string | null;
}> {
  return requestJson('/api/workspace', { method: 'GET' });
}

export async function createProfileInDb(
  profile: Omit<NamedFounderProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<NamedFounderProfile> {
  return requestJson('/api/profiles', {
    method: 'POST',
    body: JSON.stringify(profile),
  });
}

export async function updateProfileInDb(
  profile: NamedFounderProfile
): Promise<NamedFounderProfile> {
  return requestJson(`/api/profiles/${encodeURIComponent(profile.id)}`, {
    method: 'PUT',
    body: JSON.stringify(profile),
  });
}

export async function deleteProfileInDb(
  id: string
): Promise<{ deleted: boolean; profiles: NamedFounderProfile[] }> {
  return requestJson(`/api/profiles/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function savePreferencesToDb(
  prefs: Partial<AppPreferences>
): Promise<AppPreferences> {
  return requestJson('/api/preferences', {
    method: 'PUT',
    body: JSON.stringify(prefs),
  });
}

export async function createIdeaInDb(idea: IdeaRecord): Promise<IdeaRecord> {
  return requestJson('/api/ideas', {
    method: 'POST',
    body: JSON.stringify(idea),
  });
}

export async function updateIdeaInDb(idea: IdeaRecord): Promise<IdeaRecord> {
  return requestJson(`/api/ideas/${encodeURIComponent(idea.id)}`, {
    method: 'PUT',
    body: JSON.stringify(idea),
  });
}

export async function deleteIdeaInDb(
  id: string
): Promise<{ deleted: boolean; activeIdeaId: string | null }> {
  return requestJson(`/api/ideas/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function setActiveIdeaInDb(
  activeIdeaId: string | null
): Promise<{ activeIdeaId: string | null }> {
  return requestJson('/api/active-idea', {
    method: 'PUT',
    body: JSON.stringify({ activeIdeaId }),
  });
}

export async function exportWorkspaceSync(): Promise<Record<string, unknown>> {
  return requestJson('/api/sync/export', { method: 'GET' });
}

export async function importWorkspaceSync(params: {
  bundle: unknown;
  mode: 'merge' | 'replace';
}): Promise<{
  mode: 'merge' | 'replace';
  syncedAt: string;
  profilesAdded: number;
  profilesUpdated: number;
  ideasAdded: number;
  ideasUpdated: number;
  founderProfiles: NamedFounderProfile[];
  founderProfile: FounderProfile;
  appPreferences: AppPreferences;
  ideas: IdeaRecord[];
  activeIdeaId: string | null;
}> {
  return requestJson('/api/sync/import', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function checkpointDatabase(): Promise<{
  ok: boolean;
  syncedAt: string;
  meta: { schemaVersion: number; dbFileName: string; lastSyncedAt: string };
}> {
  return requestJson('/api/sync/checkpoint', {
    method: 'POST',
  });
}

// ==================== Gemini AI Strategy APIs ====================

export interface GeneratedSkillRaw {
  skill: string;
  category: RequiredSkillCategory;
  importance: 'Critical' | 'Important' | 'Nice to Have';
  whyNeeded: string;
  matchedWithProfile: boolean;
}

export async function bootstrapMindMap(
  idea: Pick<IdeaRecord, 'title' | 'summary' | 'targetMarket'>,
  founderProfile: FounderProfile,
  language: AppLanguage = loadCachedLanguage()
): Promise<{
  nodes: { label: string; details: string; category: NodeCategory }[];
  requiredSkills: GeneratedSkillRaw[];
}> {
  return requestJson('/api/ai/bootstrap-map', {
    method: 'POST',
    body: JSON.stringify({ idea, founderProfile, language }),
  });
}

export async function generateRequiredSkills(params: {
  idea: Pick<IdeaRecord, 'title' | 'summary' | 'targetMarket'>;
  founderProfile: FounderProfile;
  nodes: MindMapNode[];
  language?: AppLanguage;
}): Promise<{
  requiredSkills: GeneratedSkillRaw[];
}> {
  return requestJson('/api/ai/required-skills', {
    method: 'POST',
    body: JSON.stringify({ ...params, language: params.language ?? loadCachedLanguage() }),
  });
}

export async function expandMindMapNode(params: {
  idea: Pick<IdeaRecord, 'title' | 'summary' | 'targetMarket'>;
  founderProfile: FounderProfile;
  selectedNode: MindMapNode;
  allNodes: MindMapNode[];
  action: 'expand' | 'leverage_skills' | 'pivot' | 'stress_test' | 'custom';
  customPrompt?: string;
  language?: AppLanguage;
}): Promise<{
  strategicInsight: string;
  children: { label: string; details: string; category: NodeCategory }[];
}> {
  return requestJson('/api/ai/expand-node', {
    method: 'POST',
    body: JSON.stringify({ ...params, language: params.language ?? loadCachedLanguage() }),
  });
}

export async function generateCategoryOptions(params: {
  idea: Pick<IdeaRecord, 'title' | 'summary' | 'targetMarket'>;
  founderProfile: FounderProfile;
  selectedNode: MindMapNode;
  allNodes: MindMapNode[];
  category: Exclude<NodeCategory, 'core'>;
  language?: AppLanguage;
}): Promise<{
  strategicInsight: string;
  options: { label: string; details: string; category: Exclude<NodeCategory, 'core'> }[];
}> {
  return requestJson('/api/ai/category-options', {
    method: 'POST',
    body: JSON.stringify({ ...params, language: params.language ?? loadCachedLanguage() }),
  });
}

export async function applyPivotToIdea(params: {
  idea: Pick<IdeaRecord, 'title' | 'summary' | 'targetMarket'>;
  founderProfile: FounderProfile;
  nodes: MindMapNode[];
  requiredSkills: RequiredSkillItem[];
  questions: ValidationQuestion[];
  validationReport: ValidationReport | null;
  pivotDirection: string;
  language?: AppLanguage;
}): Promise<{
  title: string;
  summary: string;
  targetMarket: string;
  pivotRationale: string;
  nodes: { label: string; details: string; category: Exclude<NodeCategory, 'core'> }[];
  requiredSkills: GeneratedSkillRaw[];
  questions: {
    question: string;
    rationale: string;
    category: QuestionCategory;
    suggestedOptions: string[];
  }[];
}> {
  return requestJson('/api/ai/apply-pivot', {
    method: 'POST',
    body: JSON.stringify({ ...params, language: params.language ?? loadCachedLanguage() }),
  });
}

export async function generateValidationQuestions(params: {
  idea: Pick<IdeaRecord, 'title' | 'summary' | 'targetMarket'>;
  founderProfile: FounderProfile;
  nodes: MindMapNode[];
  requiredSkills: RequiredSkillItem[];
  existingQuestions: ValidationQuestion[];
  language?: AppLanguage;
}): Promise<{
  questions: {
    question: string;
    rationale: string;
    category: QuestionCategory;
    suggestedOptions: string[];
  }[];
}> {
  return requestJson('/api/ai/generate-questions', {
    method: 'POST',
    body: JSON.stringify({ ...params, language: params.language ?? loadCachedLanguage() }),
  });
}

export async function compileValidationReport(params: {
  idea: Pick<IdeaRecord, 'title' | 'summary' | 'targetMarket'>;
  founderProfile: FounderProfile;
  nodes: MindMapNode[];
  requiredSkills: RequiredSkillItem[];
  questions: ValidationQuestion[];
  language?: AppLanguage;
}): Promise<Omit<ValidationReport, 'generatedAt'>> {
  return requestJson('/api/ai/compile-report', {
    method: 'POST',
    body: JSON.stringify({ ...params, language: params.language ?? loadCachedLanguage() }),
  });
}

export async function generateLeanCanvas(params: {
  idea: Pick<IdeaRecord, 'title' | 'summary' | 'targetMarket'>;
  founderProfile: FounderProfile;
  nodes: MindMapNode[];
  requiredSkills: RequiredSkillItem[];
  validationReport: ValidationReport | null;
  currentCanvas?: LeanCanvasModel | null;
  refineInstruction?: string;
  language?: AppLanguage;
}): Promise<Omit<LeanCanvasModel, 'generatedAt'>> {
  return requestJson('/api/ai/lean-canvas', {
    method: 'POST',
    body: JSON.stringify({ ...params, language: params.language ?? loadCachedLanguage() }),
  });
}

export async function sendIdeaChatMessage(params: {
  idea: Pick<IdeaRecord, 'title' | 'summary' | 'targetMarket'>;
  founderProfile: FounderProfile;
  nodes: MindMapNode[];
  requiredSkills: RequiredSkillItem[];
  validationReport: ValidationReport | null;
  leanCanvas: LeanCanvasModel | null;
  history: Pick<IdeaChatMessage, 'role' | 'text'>[];
  message: string;
  language?: AppLanguage;
}): Promise<{
  reply: string;
  suggestedBranches: IdeaChatSuggestedBranch[];
}> {
  return requestJson('/api/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ ...params, language: params.language ?? loadCachedLanguage() }),
  });
}
