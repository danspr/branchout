import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  authenticateUserInDb,
  bootstrapFirstAdminInDb,
  closeDatabase,
  countAdminsInDb,
  countUsersInDb,
  createSessionForUser,
  createUserInDb,
  db,
  deleteFounderProfileInDb,
  deleteIdeaFromDb,
  deleteSessionByToken,
  deleteUserByAdmin,
  exportUserWorkspaceBundle,
  getActiveIdeaIdFromDb,
  getAiSystemConfigFromDb,
  getAllIdeasFromDb,
  getAppPreferencesFromDb,
  getDatabaseMeta,
  getFounderProfileByIdFromDb,
  getFounderProfileFromDb,
  getFounderProfilesFromDb,
  getIdeaByIdFromDb,
  getMaskedAiSystemConfig,
  getPublicAiStatus,
  getUserByUsernameInDb,
  getUserBySessionToken,
  importUserWorkspaceBundle,
  isValidUsername,
  listAllUsersForAdmin,
  saveAiSystemConfigToDb,
  saveAppPreferencesToDb,
  setActiveIdeaIdInDb,
  syncDatabase,
  updateUserByAdmin,
  upsertFounderProfileInDb,
  upsertIdeaToDb,
  type AiProviderMode,
  type StoredAppPreferences,
  type StoredIdeaRecord,
  type StoredNamedFounderProfile,
  type StoredUser,
  type UserRole,
} from './db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface AuthedRequest extends express.Request {
  authUser?: StoredUser;
  authToken?: string;
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

const SESSION_COOKIE_NAME = 'branchout_session';
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function isHttpsRequest(req: express.Request): boolean {
  if (req.secure) return true;
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return false;
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const https = isHttpsRequest(req);
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    path: '/',
    maxAge: SESSION_MAX_AGE_MS,
    sameSite: https ? 'none' : 'lax',
    secure: https,
  });
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const https = isHttpsRequest(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    path: '/',
    sameSite: https ? 'none' : 'lax',
    secure: https,
  });
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function extractCookieToken(req: express.Request): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    if (part.slice(0, eqIdx).trim() === SESSION_COOKIE_NAME) {
      const val = decodeURIComponent(part.slice(eqIdx + 1).trim());
      return val || null;
    }
  }
  return null;
}

function extractSessionToken(req: express.Request): string | null {
  return extractBearerToken(req) || extractCookieToken(req);
}

function requireAuth(
  req: AuthedRequest,
  res: express.Response,
  next: express.NextFunction
) {
  const token = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const user = getUserBySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.authUser = user;
  req.authToken = token;
  next();
}

function requireAdmin(
  req: AuthedRequest,
  res: express.Response,
  next: express.NextFunction
) {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  if (req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Local administrator access required.' });
    return;
  }
  next();
}

function getEffectiveGeminiKey(overrideKey?: string): string {
  const cfg = getAiSystemConfigFromDb();
  const envKey = (process.env.GEMINI_API_KEY || '').trim();
  const validEnv = envKey && envKey !== 'MY_GEMINI_API_KEY' ? envKey : '';
  return (overrideKey ?? '').trim() || cfg.geminiApiKey || validEnv;
}

function getGeminiClient(overrideKey?: string): GoogleGenAI {
  const apiKey = getEffectiveGeminiKey(overrideKey);
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeNineRouterUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('NINE_ROUTER_URL_INVALID');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('NINE_ROUTER_URL_INVALID');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('NINE_ROUTER_URL_INVALID');
  }
  const host = parsed.hostname.toLowerCase();
  if (host === '169.254.169.254' || host === 'metadata.google.internal' || host === 'metadata.goog') {
    throw new Error('NINE_ROUTER_URL_INVALID');
  }
  let cleanPath = parsed.pathname.replace(/\/+$/, '');
  if (!cleanPath || cleanPath === '/') {
    cleanPath = '/v1';
  }
  return `${parsed.origin}${cleanPath}`;
}

function extractOpenAiMessageText(payload: unknown): string {
  const p = payload as {
    choices?: { message?: { content?: unknown }; text?: string }[];
  };
  const choice = p?.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && 'text' in part) {
          return String((part as { text?: unknown }).text ?? '');
        }
        return '';
      })
      .join('\n');
  }
  if (typeof choice?.text === 'string') return choice.text;
  return '';
}

function extractJsonObjectText(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (cleaned.startsWith('{') && cleaned.endsWith('}')) {
    return cleaned;
  }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

function extractOpenAiStreamText(raw: string): string {
  const parts: string[] = [];
  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') continue;
    try {
      const parsed = JSON.parse(payload) as {
        choices?: { delta?: { content?: string }; message?: { content?: string }; text?: string }[];
      };
      const choice = parsed?.choices?.[0];
      if (typeof choice?.delta?.content === 'string') {
        parts.push(choice.delta.content);
      } else if (typeof choice?.message?.content === 'string') {
        parts.push(choice.message.content);
      } else if (typeof choice?.text === 'string') {
        parts.push(choice.text);
      }
    } catch {
      // ignore partial SSE chunks
    }
  }
  return parts.join('');
}

async function callNineRouterChatCompletions(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
  expectJson: boolean;
  timeoutMs?: number;
}): Promise<string> {
  const normalizedBase = normalizeNineRouterUrl(params.baseUrl);
  const endpoint = `${normalizedBase}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (params.apiKey.trim()) {
    headers.Authorization = `Bearer ${params.apiKey.trim()}`;
  }

  const timeoutMs = params.timeoutMs ?? 90000;

  const sendReq = async (withResponseFormat: boolean) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const body: Record<string, unknown> = {
        model: params.model,
        messages: params.messages,
        temperature: 0.4,
        stream: false,
      };
      if (withResponseFormat) {
        body.response_format = { type: 'json_object' };
      }
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await res.text();
      return { ok: res.ok, status: res.status, text };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('NINE_ROUTER_TIMEOUT');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  };

  let resp = await sendReq(params.expectJson);
  if (!resp.ok && params.expectJson && (resp.status === 400 || resp.status === 422)) {
    // Fallback if a 9Router upstream model rejects response_format
    resp = await sendReq(false);
  }

  if (!resp.ok) {
    let errMsg = `9Router returned HTTP ${resp.status}`;
    try {
      const parsedErr = JSON.parse(resp.text) as { error?: { message?: string } | string };
      if (typeof parsedErr?.error === 'string') errMsg = parsedErr.error;
      else if (parsedErr?.error?.message) errMsg = parsedErr.error.message;
    } catch {
      if (resp.text.trim()) errMsg = `${errMsg}: ${resp.text.slice(0, 200)}`;
    }
    throw new Error(errMsg);
  }

  const trimmed = resp.text.trim();
  if (trimmed.startsWith('data:')) {
    return extractOpenAiStreamText(trimmed);
  }
  try {
    const data = JSON.parse(trimmed) as unknown;
    return extractOpenAiMessageText(data);
  } catch {
    const sseFallback = extractOpenAiStreamText(trimmed);
    if (sseFallback) return sseFallback;
    throw new Error('9Router returned an invalid non-JSON response payload.');
  }
}

async function generateStructuredJson<T>(params: {
  prompt: string;
  systemInstruction?: string;
  schemaDescription: string;
  responseSchema: unknown;
  thinkingLevel?: ThinkingLevel;
  history?: { role: 'user' | 'assistant'; content: string }[];
  fallback: T;
}): Promise<T> {
  const cfg = getAiSystemConfigFromDb();

  if (cfg.provider === '9router') {
    const model = cfg.nineRouterModel.trim();
    if (!model) {
      throw new Error('NINE_ROUTER_MODEL_MISSING');
    }
    const apiKey = cfg.nineRouterApiKey || (process.env.NINE_ROUTER_API_KEY || '').trim();
    const systemContent = [
      params.systemInstruction || 'You are a helpful, structured venture strategy assistant.',
      'CRITICAL OUTPUT FORMAT: Return ONLY a single valid JSON object (no markdown fences, no extra commentary) matching this exact structure:',
      params.schemaDescription,
    ].join('\n\n');

    const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
      { role: 'system', content: systemContent },
      ...(params.history || []),
      { role: 'user', content: params.prompt },
    ];

    const rawText = await callNineRouterChatCompletions({
      baseUrl: cfg.nineRouterBaseUrl,
      apiKey,
      model,
      messages,
      expectJson: true,
    });

    const jsonText = extractJsonObjectText(rawText);
    return parseGeminiJson<T>(jsonText, params.fallback);
  }

  const ai = getGeminiClient();
  const model = cfg.geminiModel || 'gemini-4-hydrogen';
  const supportsThinking =
    model.startsWith('gemini-3') || model.startsWith('gemini-4');

  if (params.history && params.history.length > 0) {
    const chat = ai.chats.create({
      model,
      history: params.history.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      config: {
        systemInstruction: params.systemInstruction,
        ...(supportsThinking && params.thinkingLevel
          ? { thinkingConfig: { thinkingLevel: params.thinkingLevel } }
          : {}),
        responseMimeType: 'application/json',
        responseSchema: params.responseSchema,
      },
    });
    const response = await chat.sendMessage({ message: params.prompt });
    return parseGeminiJson<T>(response.text, params.fallback);
  }

  const response = await ai.models.generateContent({
    model,
    contents: params.prompt,
    config: {
      ...(params.systemInstruction ? { systemInstruction: params.systemInstruction } : {}),
      ...(supportsThinking && params.thinkingLevel
        ? { thinkingConfig: { thinkingLevel: params.thinkingLevel } }
        : {}),
      responseMimeType: 'application/json',
      responseSchema: params.responseSchema,
    },
  });

  return parseGeminiJson<T>(response.text, params.fallback);
}

function handleApiError(res: express.Response, err: unknown) {
  console.error('Server error:', err);
  const msg = err instanceof Error ? err.message : String(err);
  if (msg === 'GEMINI_API_KEY_MISSING') {
    res.status(500).json({
      error:
        'Gemini API key is not configured. Ask the local administrator to set it in Settings or configure GEMINI_API_KEY.',
    });
    return;
  }
  if (msg === 'NINE_ROUTER_URL_INVALID') {
    res.status(400).json({
      error:
        '9Router Base URL is invalid. Ask the local administrator to configure a valid http:// or https:// 9Router URL in Settings.',
    });
    return;
  }
  if (msg === 'NINE_ROUTER_MODEL_MISSING') {
    res.status(400).json({
      error:
        '9Router Model ID is not configured. Ask the local administrator to choose a 9Router model or combo in Settings.',
    });
    return;
  }
  if (msg === 'NINE_ROUTER_TIMEOUT') {
    res.status(504).json({
      error:
        '9Router upstream timed out while waiting for a response. Try selecting another model or check your 9Router upstream provider.',
    });
    return;
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error: 'AI provider quota limit reached. Please try again shortly or check your API key quota.',
    });
    return;
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    res.status(403).json({
      error: 'AI provider API key was rejected. Ask the local administrator to verify the key in Settings.',
    });
    return;
  }
  if (msg.includes('NOT_FOUND') || /\b404\b/.test(msg)) {
    res.status(502).json({
      error: `Configured AI model or endpoint returned 404 (${msg}). Ask the local administrator to verify the model name and provider settings.`,
    });
    return;
  }
  res.status(500).json({
    error: msg || 'Internal server error.',
  });
}

function formatFounderContext(profile: {
  skills?: string[];
  experience?: string;
  passion?: string;
  constraints?: string;
}): string {
  const skills =
    Array.isArray(profile?.skills) && profile.skills.length > 0
      ? profile.skills.join(', ')
      : 'Not specified';
  return [
    `Founder Skills: ${skills}`,
    `Founder Experience: ${profile?.experience?.trim() || 'Not specified'}`,
    `Founder Passion / Motivation: ${profile?.passion?.trim() || 'Not specified'}`,
    `Constraints (Time/Budget/Setup): ${profile?.constraints?.trim() || 'Not specified'}`,
  ].join('\n');
}

function formatRequiredSkillsContext(requiredSkills: unknown): string {
  if (!Array.isArray(requiredSkills) || requiredSkills.length === 0) {
    return 'Not generated yet.';
  }
  return requiredSkills
    .map((item) => {
      const s = item as {
        skill?: string;
        category?: string;
        importance?: string;
        userCompleted?: boolean;
      };
      const status = s.userCompleted ? 'DONE (Founder has this skill)' : 'MISSING / NOT DONE';
      return `- [${s.importance || 'Important'} | ${s.category || 'General'}] ${s.skill || 'Skill'} -> ${status}`;
    })
    .join('\n');
}

function formatLanguageDirective(language: unknown): string {
  if (language === 'id') {
    return [
      'LANGUAGE REQUIREMENT: Respond in proper, natural, well-structured Bahasa Indonesia (EYD/KBBI, professional startup & business tone—avoid stiff literal or machine-translated phrasing).',
      'TERMINOLOGY RULE: For technical, startup, or business vocabulary that sounds awkward or unnatural when translated literally into Indonesian, keep the standard English terms instead (for example: Mind Map, Node, Pivot, Verdict, Skillset, Unit Economics, MVP, Bootstrap, Workflow, Channel, Unique Value Proposition, Unfair Advantage, Revenue Streams, Cost Structure, Key Metrics, Customer Segments, Onboarding, Follow-up, Retention, Cash Flow, B2B, SaaS).',
      'All human-readable values (labels, details, descriptions, insights, skill names, whyNeeded, questions, rationales, suggestedOptions, headlines, summaries, strengths, gaps, risks, mitigations, steps, timeframes, pivots, Lean Canvas blocks, and chat replies) MUST follow this natural Bahasa Indonesia + standard English terminology standard.',
      'Keep JSON field names and fixed enum values exactly as required by the schema.',
    ].join('\n');
  }
  return 'LANGUAGE REQUIREMENT: Respond in clear, natural English.';
}

function parseGeminiJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return fallback;
  return JSON.parse(cleaned) as T;
}

// ==================== Health & Authentication Endpoints ====================

app.get('/api/health', (_req, res) => {
  try {
    db.prepare('SELECT 1').get();
    const meta = getDatabaseMeta();
    res.json({
      ok: true,
      db: 'connected',
      schemaVersion: meta.schemaVersion,
      lastSyncedAt: meta.lastSyncedAt,
    });
  } catch (err) {
    res.status(503).json({
      ok: false,
      db: 'error',
      error: err instanceof Error ? err.message : 'Database unavailable',
    });
  }
});

app.get('/api/auth/bootstrap-status', (_req, res) => {
  try {
    res.json({
      hasAdmin: countAdminsInDb() > 0,
      userCount: countUsersInDb(),
    });
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/auth/setup-admin', (req, res) => {
  try {
    if (countAdminsInDb() > 0) {
      res.status(403).json({
        error: 'Local administrator is already configured. Please sign in.',
      });
      return;
    }
    const { name, username, password } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Please enter admin name (at least 2 characters).' });
      return;
    }
    if (typeof username !== 'string' || !isValidUsername(username)) {
      res.status(400).json({
        error: 'Username must be 2–40 characters using letters, numbers, dots, underscores, or hyphens.',
      });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    const user = bootstrapFirstAdminInDb({ name, username, password });
    const token = createSessionForUser(user.id);
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'ADMIN_ALREADY_EXISTS') {
      res.status(403).json({ error: 'Local administrator is already configured.' });
      return;
    }
    if (msg === 'USERNAME_ALREADY_EXISTS') {
      res.status(409).json({ error: 'This username is already taken by another user.' });
      return;
    }
    handleApiError(res, err);
  }
});

app.post('/api/auth/register', (_req, res) => {
  res.status(403).json({
    error: 'Self-registration is disabled. Only the local administrator can add new users.',
  });
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { username, password } = req.body ?? {};
    if (
      typeof username !== 'string' ||
      typeof password !== 'string' ||
      !username.trim() ||
      !password
    ) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }
    const user = authenticateUserInDb(username, password);
    if (!user) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }
    const token = createSessionForUser(user.id);
    setSessionCookie(req, res, token);
    res.json({ token, user });
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/auth/logout', (req: AuthedRequest, res) => {
  try {
    const token = extractSessionToken(req);
    if (token) {
      deleteSessionByToken(token);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch (err) {
    handleApiError(res, err);
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({
    user: req.authUser,
    aiStatus: getPublicAiStatus(),
  });
});

// ==================== Local Admin: User Management & AI/9Router Config ====================

app.get('/api/admin/users', requireAuth, requireAdmin, (_req: AuthedRequest, res) => {
  try {
    res.json({ users: listAllUsersForAdmin() });
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/admin/users', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const { name, username, password, role } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'User name must be at least 2 characters.' });
      return;
    }
    if (typeof username !== 'string' || !isValidUsername(username)) {
      res.status(400).json({
        error: 'Username must be 2–40 characters using letters, numbers, dots, underscores, or hyphens.',
      });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }
    const existing = getUserByUsernameInDb(username);
    if (existing) {
      res.status(409).json({ error: 'A user with this username already exists.' });
      return;
    }
    const userRole: UserRole = role === 'admin' ? 'admin' : 'user';
    const created = createUserInDb({ name, username, password, role: userRole });
    syncDatabase();
    res.status(201).json({ user: created });
  } catch (err) {
    handleApiError(res, err);
  }
});

app.put('/api/admin/users/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const userId = String(req.params.id || '').trim();
    const { name, role, password } = req.body ?? {};
    if (typeof name === 'string' && name.trim().length > 0 && name.trim().length < 2) {
      res.status(400).json({ error: 'User name must be at least 2 characters.' });
      return;
    }
    if (typeof password === 'string' && password.length > 0 && password.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters long.' });
      return;
    }
    const updated = updateUserByAdmin({
      userId,
      actorUserId: req.authUser!.id,
      name: typeof name === 'string' ? name : undefined,
      role: role === 'admin' || role === 'user' ? role : undefined,
      password: typeof password === 'string' ? password : undefined,
    });
    syncDatabase();
    res.json({ user: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'USER_NOT_FOUND') {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (msg === 'CANNOT_DEMOTE_SELF' || msg === 'CANNOT_DEMOTE_LAST_ADMIN') {
      res.status(400).json({ error: 'Cannot remove admin role from yourself or the last admin.' });
      return;
    }
    handleApiError(res, err);
  }
});

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const userId = String(req.params.id || '').trim();
    deleteUserByAdmin({
      userId,
      actorUserId: req.authUser!.id,
    });
    syncDatabase();
    res.json({ deleted: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'USER_NOT_FOUND') {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (msg === 'CANNOT_DELETE_SELF' || msg === 'CANNOT_DELETE_LAST_ADMIN') {
      res.status(400).json({ error: 'Cannot delete your own account or the last admin.' });
      return;
    }
    handleApiError(res, err);
  }
});

app.get('/api/admin/ai-settings', requireAuth, requireAdmin, (_req: AuthedRequest, res) => {
  try {
    res.json({
      config: getMaskedAiSystemConfig(),
      publicStatus: getPublicAiStatus(),
    });
  } catch (err) {
    handleApiError(res, err);
  }
});

app.put('/api/admin/ai-settings', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const {
      provider,
      geminiApiKey,
      clearGeminiApiKey,
      geminiModel,
      nineRouterBaseUrl,
      nineRouterApiKey,
      clearNineRouterApiKey,
      nineRouterModel,
    } = req.body ?? {};

    let validatedBaseUrl: string | undefined;
    if (typeof nineRouterBaseUrl === 'string' && nineRouterBaseUrl.trim()) {
      validatedBaseUrl = normalizeNineRouterUrl(nineRouterBaseUrl);
    }

    const nextProvider: AiProviderMode | undefined =
      provider === '9router' ? '9router' : provider === 'gemini' ? 'gemini' : undefined;

    const config = saveAiSystemConfigToDb({
      provider: nextProvider,
      geminiApiKey: typeof geminiApiKey === 'string' ? geminiApiKey : undefined,
      clearGeminiApiKey: Boolean(clearGeminiApiKey),
      geminiModel: typeof geminiModel === 'string' ? geminiModel : undefined,
      nineRouterBaseUrl: validatedBaseUrl,
      nineRouterApiKey: typeof nineRouterApiKey === 'string' ? nineRouterApiKey : undefined,
      clearNineRouterApiKey: Boolean(clearNineRouterApiKey),
      nineRouterModel: typeof nineRouterModel === 'string' ? nineRouterModel : undefined,
    });

    res.json({
      config,
      publicStatus: getPublicAiStatus(),
    });
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/admin/ai-settings/test', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const saved = getAiSystemConfigFromDb();
    const body = req.body ?? {};
    const testProvider: AiProviderMode =
      body.provider === '9router'
        ? '9router'
        : body.provider === 'gemini'
          ? 'gemini'
          : saved.provider;

    if (testProvider === '9router') {
      const rawUrl =
        typeof body.nineRouterBaseUrl === 'string' && body.nineRouterBaseUrl.trim()
          ? body.nineRouterBaseUrl
          : saved.nineRouterBaseUrl;
      const baseUrl = normalizeNineRouterUrl(rawUrl);
      const apiKey =
        (typeof body.nineRouterApiKey === 'string' && body.nineRouterApiKey.trim()) ||
        saved.nineRouterApiKey ||
        (process.env.NINE_ROUTER_API_KEY || '').trim();

      const headers: Record<string, string> = {};
      if (apiKey) {
        headers.Authorization = `Bearer ${apiKey}`;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      let models: string[] = [];
      try {
        const resp = await fetch(`${baseUrl}/models`, {
          method: 'GET',
          headers,
          signal: controller.signal,
        });
        if (!resp.ok) {
          const text = await resp.text().catch(() => '');
          res.status(502).json({
            error: `9Router /models returned HTTP ${resp.status}${text ? `: ${text.slice(0, 160)}` : ''}`,
          });
          return;
        }
        const json = (await resp.json()) as {
          data?: { id?: string }[];
          models?: { id?: string }[];
        };
        const list = Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json?.models)
            ? json.models
            : [];
        models = Array.from(
          new Set(
            list
              .map((item) => (typeof item?.id === 'string' ? item.id.trim() : ''))
              .filter(Boolean)
          )
        );
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          res.status(504).json({
            error: `9Router /models timed out after 15s at ${baseUrl}. Check that 9Router is running and reachable.`,
          });
          return;
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }

      const targetModel =
        (typeof body.nineRouterModel === 'string' && body.nineRouterModel.trim()) ||
        saved.nineRouterModel;

      let completionOk: boolean | undefined;
      let completionError: string | undefined;
      let sample: string | undefined;

      if (targetModel && body.verifyCompletion) {
        try {
          const text = await callNineRouterChatCompletions({
            baseUrl,
            apiKey,
            model: targetModel,
            messages: [{ role: 'user', content: 'Reply with OK' }],
            expectJson: false,
            timeoutMs: 25000,
          });
          completionOk = true;
          sample = (text || 'OK').slice(0, 60);
        } catch (err) {
          completionOk = false;
          const rawErr = err instanceof Error ? err.message : String(err);
          completionError =
            rawErr === 'NINE_ROUTER_TIMEOUT'
              ? `Model "${targetModel}" did not respond within 25s (upstream timeout).`
              : rawErr;
        }
      }

      res.json({
        ok: true,
        provider: '9router',
        baseUrl,
        models,
        model: targetModel || models[0] || '',
        ...(typeof completionOk === 'boolean' ? { completionOk } : {}),
        ...(completionError ? { completionError } : {}),
        ...(sample ? { sample } : {}),
      });
      return;
    }

    const overrideKey =
      typeof body.geminiApiKey === 'string' && body.geminiApiKey.trim()
        ? body.geminiApiKey.trim()
        : undefined;
    const model =
      (typeof body.geminiModel === 'string' && body.geminiModel.trim()) ||
      saved.geminiModel ||
      'gemini-4-hydrogen';
    const ai = getGeminiClient(overrideKey);
    const result = await ai.models.generateContent({
      model,
      contents: 'Reply with OK',
    });
    res.json({
      ok: true,
      provider: 'gemini',
      model,
      sample: (result.text || 'OK').slice(0, 40),
    });
  } catch (err) {
    handleApiError(res, err);
  }
});

// ==================== User-Scoped SQLite Workspace Endpoints ====================

app.get('/api/workspace', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const founderProfiles = getFounderProfilesFromDb(userId);
    const founderProfile = getFounderProfileFromDb(userId);
    const appPreferences = getAppPreferencesFromDb(userId);
    const ideas = getAllIdeasFromDb(userId);
    let activeIdeaId = getActiveIdeaIdFromDb(userId);
    if (activeIdeaId && !ideas.some((i) => i.id === activeIdeaId)) {
      activeIdeaId = ideas[0]?.id ?? null;
      setActiveIdeaIdInDb(userId, activeIdeaId);
    } else if (!activeIdeaId && ideas.length > 0) {
      activeIdeaId = ideas[0].id;
      setActiveIdeaIdInDb(userId, activeIdeaId);
    }
    res.json({ founderProfiles, founderProfile, appPreferences, ideas, activeIdeaId });
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/profiles', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const body = req.body as Partial<StoredNamedFounderProfile>;
    if (!body || typeof body !== 'object' || typeof body.name !== 'string' || !body.name.trim()) {
      res.status(400).json({ error: 'Profile name is required.' });
      return;
    }
    const profileId = `prof_${crypto.randomUUID()}`;

    const saved = upsertFounderProfileInDb(userId, {
      ...body,
      id: profileId,
    });
    res.status(201).json(saved);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.put('/api/profiles/:id', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const id = req.params.id;
    if (!id || typeof id !== 'string') {
      res.status(400).json({ error: 'Invalid profile id.' });
      return;
    }
    const existing = getFounderProfileByIdFromDb(userId, id);
    if (!existing) {
      res.status(404).json({ error: 'Founder profile not found.' });
      return;
    }
    const body = req.body as Partial<StoredNamedFounderProfile>;
    const saved = upsertFounderProfileInDb(userId, {
      ...existing,
      ...body,
      id,
    });
    res.json(saved);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.delete('/api/profiles/:id', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const id = req.params.id;
    const deleted = deleteFounderProfileInDb(userId, id);
    if (!deleted) {
      res.status(404).json({ error: 'Founder profile not found.' });
      return;
    }
    const profiles = getFounderProfilesFromDb(userId);
    res.json({ deleted: true, profiles });
  } catch (err) {
    handleApiError(res, err);
  }
});

app.put('/api/preferences', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const body = req.body as Partial<StoredAppPreferences>;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid preferences payload.' });
      return;
    }
    const saved = saveAppPreferencesToDb(userId, body);
    res.json(saved);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/ideas', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const body = req.body as Partial<StoredIdeaRecord>;
    if (!body?.id || !body?.title || !body?.summary) {
      res.status(400).json({ error: 'Idea id, title, and summary are required.' });
      return;
    }
    const saved = upsertIdeaToDb(userId, {
      id: body.id,
      title: body.title,
      summary: body.summary,
      targetMarket: body.targetMarket || '',
      createdAt: body.createdAt || new Date().toISOString(),
      updatedAt: body.updatedAt || new Date().toISOString(),
      userPreference: body.userPreference || 'unmarked',
      userNotes: body.userNotes || '',
      profileContext: body.profileContext ?? null,
      requiredSkills: Array.isArray(body.requiredSkills) ? body.requiredSkills : [],
      mindMap: body.mindMap || { nodes: [], edges: [] },
      qaSession: body.qaSession || { questions: [] },
      validationReport: body.validationReport ?? null,
      leanCanvas: body.leanCanvas ?? null,
      chatHistory: Array.isArray(body.chatHistory) ? body.chatHistory : [],
    });
    setActiveIdeaIdInDb(userId, saved.id);
    res.status(201).json(saved);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.put('/api/ideas/:id', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const id = req.params.id;
    if (!id || typeof id !== 'string') {
      res.status(400).json({ error: 'Invalid idea id.' });
      return;
    }
    const existing = getIdeaByIdFromDb(userId, id);
    if (!existing) {
      res.status(404).json({ error: 'Idea not found.' });
      return;
    }
    const body = req.body as Partial<StoredIdeaRecord>;
    const saved = upsertIdeaToDb(userId, {
      ...existing,
      ...body,
      id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    });
    res.json(saved);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.delete('/api/ideas/:id', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const id = req.params.id;
    deleteIdeaFromDb(userId, id);
    const activeId = getActiveIdeaIdFromDb(userId);
    if (activeId === id) {
      const remaining = getAllIdeasFromDb(userId);
      setActiveIdeaIdInDb(userId, remaining[0]?.id ?? null);
    }
    res.json({ deleted: true, activeIdeaId: getActiveIdeaIdFromDb(userId) });
  } catch (err) {
    handleApiError(res, err);
  }
});

app.put('/api/active-idea', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const { activeIdeaId } = req.body ?? {};
    setActiveIdeaIdInDb(
      userId,
      typeof activeIdeaId === 'string' && activeIdeaId ? activeIdeaId : null
    );
    res.json({ activeIdeaId: getActiveIdeaIdFromDb(userId) });
  } catch (err) {
    handleApiError(res, err);
  }
});

// ==================== Database Sync Endpoints ====================

app.get('/api/sync/export', requireAuth, (req: AuthedRequest, res) => {
  try {
    const user = req.authUser!;
    const bundle = exportUserWorkspaceBundle(user.id, user);
    res.json(bundle);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/sync/import', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const { bundle, mode } = req.body ?? {};
    const syncMode = mode === 'replace' ? 'replace' : 'merge';
    const result = importUserWorkspaceBundle(userId, bundle, syncMode);
    res.json(result);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/sync/checkpoint', requireAuth, (_req: AuthedRequest, res) => {
  try {
    const syncRes = syncDatabase();
    res.json({
      ...syncRes,
      meta: getDatabaseMeta(),
    });
  } catch (err) {
    handleApiError(res, err);
  }
});

// ==================== Gemini AI Endpoints (Authenticated) ====================

app.post('/api/ai/bootstrap-map', requireAuth, async (req, res) => {
  try {
    const { idea, founderProfile, language } = req.body ?? {};
    if (!idea?.title || !idea?.summary) {
      res.status(400).json({ error: 'Idea title and summary are required.' });
      return;
    }

    const prompt = `You are a pragmatic venture strategist and business architect.
Analyze this business idea together with the founder's actual skills, experience, passion, and constraints.

${formatLanguageDirective(language)}

${formatFounderContext(founderProfile)}

Business Idea:
Title: ${idea.title}
Summary: ${idea.summary}
Target Market: ${idea.targetMarket || 'To be refined'}

Part A - Generate 6 high-impact initial mind map branches attached to the core idea:
- skill_leverage (how the founder's specific skills/passion create an edge)
- strategy (core product or go-to-market wedge)
- channel (realistic customer acquisition path given constraints)
- monetization (pricing / revenue mechanism)
- risk (key assumption or founder-fit gap to watch)
- pivot (an alternative angle worth exploring)
Keep node labels concise (3-6 words) and details crisp (1-2 actionable sentences).

Part B - Generate the 6 essential skills required to build, launch, and run this specific business idea ("requiredSkills"):
For each required skill provide:
- skill: concise skill name (2-5 words)
- category: one of Technical, Sales & Growth, Operations, Domain & Compliance, Finance & Strategy
- importance: Critical, Important, or Nice to Have
- whyNeeded: 1 concise sentence explaining why this idea needs this skill to succeed
- matchedWithProfile: true if the Founder Skills or Founder Experience clearly demonstrates this capability, false otherwise.`;

    const parsed = await generateStructuredJson({
      prompt,
      thinkingLevel: ThinkingLevel.LOW,
      schemaDescription: `{
  "nodes": [{ "label": "string", "details": "string", "category": "strategy|channel|monetization|risk|pivot|skill_leverage" }],
  "requiredSkills": [{ "skill": "string", "category": "Technical|Sales & Growth|Operations|Domain & Compliance|Finance & Strategy", "importance": "Critical|Important|Nice to Have", "whyNeeded": "string", "matchedWithProfile": true }]
}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          nodes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                details: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: ['strategy', 'channel', 'monetization', 'risk', 'pivot', 'skill_leverage'],
                },
              },
              required: ['label', 'details', 'category'],
            },
          },
          requiredSkills: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                skill: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: [
                    'Technical',
                    'Sales & Growth',
                    'Operations',
                    'Domain & Compliance',
                    'Finance & Strategy',
                  ],
                },
                importance: {
                  type: Type.STRING,
                  enum: ['Critical', 'Important', 'Nice to Have'],
                },
                whyNeeded: { type: Type.STRING },
                matchedWithProfile: { type: Type.BOOLEAN },
              },
              required: ['skill', 'category', 'importance', 'whyNeeded', 'matchedWithProfile'],
            },
          },
        },
        required: ['nodes', 'requiredSkills'],
      },
      fallback: { nodes: [], requiredSkills: [] },
    });

    res.json(parsed);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/ai/required-skills', requireAuth, async (req, res) => {
  try {
    const { idea, founderProfile, nodes, language } = req.body ?? {};
    if (!idea?.title || !idea?.summary) {
      res.status(400).json({ error: 'Idea title and summary are required.' });
      return;
    }

    const mapSummary = Array.isArray(nodes)
      ? nodes.map((n: { label: string; category: string }) => `- [${n.category}] ${n.label}`).join('\n')
      : '';

    const prompt = `You are a startup operations and capability assessor.
Identify the exact skillset required to build, launch, and operate this business idea successfully, and compare each required skill against the founder's profile.

${formatLanguageDirective(language)}

${formatFounderContext(founderProfile)}

Business Idea:
Title: ${idea.title}
Summary: ${idea.summary}
Target Market: ${idea.targetMarket || 'Not specified'}

Mind Map Context:
${mapSummary || 'Root concept'}

Generate 6-8 concrete skills required to run this business. For each skill:
- skill: concise name (2-5 words)
- category: Technical | Sales & Growth | Operations | Domain & Compliance | Finance & Strategy
- importance: Critical | Important | Nice to Have
- whyNeeded: 1 practical sentence explaining why it matters for running this business
- matchedWithProfile: true if the founder already possesses this skill based on their skills/experience, false if missing or weak.`;

    const parsed = await generateStructuredJson({
      prompt,
      thinkingLevel: ThinkingLevel.LOW,
      schemaDescription: `{
  "requiredSkills": [{ "skill": "string", "category": "Technical|Sales & Growth|Operations|Domain & Compliance|Finance & Strategy", "importance": "Critical|Important|Nice to Have", "whyNeeded": "string", "matchedWithProfile": true }]
}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          requiredSkills: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                skill: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: [
                    'Technical',
                    'Sales & Growth',
                    'Operations',
                    'Domain & Compliance',
                    'Finance & Strategy',
                  ],
                },
                importance: {
                  type: Type.STRING,
                  enum: ['Critical', 'Important', 'Nice to Have'],
                },
                whyNeeded: { type: Type.STRING },
                matchedWithProfile: { type: Type.BOOLEAN },
              },
              required: ['skill', 'category', 'importance', 'whyNeeded', 'matchedWithProfile'],
            },
          },
        },
        required: ['requiredSkills'],
      },
      fallback: { requiredSkills: [] },
    });

    res.json(parsed);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/ai/expand-node', requireAuth, async (req, res) => {
  try {
    const { idea, founderProfile, selectedNode, allNodes, action, customPrompt, language } = req.body ?? {};
    if (!idea?.title || !selectedNode?.label) {
      res.status(400).json({ error: 'Idea context and selected node are required.' });
      return;
    }

    const existingLabels = Array.isArray(allNodes)
      ? allNodes.map((n: { label: string; category: string }) => `- [${n.category}] ${n.label}`).join('\n')
      : '';

    const actionGuidance: Record<string, string> = {
      expand: 'Generate 3 concrete strategic sub-branches that deepen execution, product scope, or distribution for this node.',
      leverage_skills: 'Generate 3 sub-branches that explicitly connect the founder’s unique skills, experience, and passion to this node for an unfair advantage.',
      pivot: 'Generate 3 bold but realistic pivot angles or alternative business models branching off this node.',
      stress_test: 'Generate 3 critical failure points, bottlenecks, or skill/market blind spots branching off this node.',
      custom: `Follow the user's custom brainstorm prompt strictly: "${customPrompt || 'Expand this branch'}"`,
    };

    const prompt = `You are a sharp venture strategist helping a founder brainstorm on a business mind map.

${formatLanguageDirective(language)}

${formatFounderContext(founderProfile)}

Business Idea: ${idea.title}
Summary: ${idea.summary}
Target Market: ${idea.targetMarket || 'Unspecified'}

Existing Mind Map Nodes:
${existingLabels}

Focused Node to Expand:
Label: ${selectedNode.label}
Category: ${selectedNode.category}
Details: ${selectedNode.details || 'None'}

Directive:
${actionGuidance[action] || actionGuidance.expand}
${customPrompt && action !== 'custom' ? `Additional user note: ${customPrompt}` : ''}

Avoid duplicating existing nodes. Keep labels crisp (3-6 words) and details practical (1-2 sentences). Also provide a 1-sentence strategicInsight connecting these new branches to the founder's profile.`;

    const parsed = await generateStructuredJson({
      prompt,
      thinkingLevel: ThinkingLevel.LOW,
      schemaDescription: `{
  "strategicInsight": "string",
  "children": [{ "label": "string", "details": "string", "category": "strategy|channel|monetization|risk|pivot|skill_leverage" }]
}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          strategicInsight: { type: Type.STRING },
          children: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                details: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: ['strategy', 'channel', 'monetization', 'risk', 'pivot', 'skill_leverage'],
                },
              },
              required: ['label', 'details', 'category'],
            },
          },
        },
        required: ['strategicInsight', 'children'],
      },
      fallback: { strategicInsight: '', children: [] },
    });

    res.json(parsed);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/ai/category-options', requireAuth, async (req, res) => {
  try {
    const { idea, founderProfile, selectedNode, allNodes, category, language } = req.body ?? {};
    const validCategories = ['strategy', 'channel', 'monetization', 'risk', 'pivot', 'skill_leverage'];
    if (!idea?.title || !selectedNode?.label || !validCategories.includes(category)) {
      res.status(400).json({ error: 'Idea context, selected node, and a valid category are required.' });
      return;
    }

    const existingLabels = Array.isArray(allNodes)
      ? allNodes.map((n: { label: string; category: string }) => `- [${n.category}] ${n.label}`).join('\n')
      : '';

    const categoryGuidance: Record<string, string> = {
      strategy: 'distinct strategic approaches, wedge offerings, or product positioning choices',
      channel: 'concrete customer acquisition or distribution channels realistic for this founder',
      monetization: 'practical pricing tiers, revenue models, or value-capture mechanisms',
      risk: 'critical assumptions, failure points, or market/founder blind spots to mitigate',
      pivot: 'bold yet grounded alternative business directions or target segments',
      skill_leverage: 'unfair advantages directly leveraging the founder’s existing skills, experience, and passion',
    };

    const prompt = `You are a pragmatic venture strategist helping a founder explore targeted options on a business mind map.

${formatLanguageDirective(language)}

${formatFounderContext(founderProfile)}

Business Idea: ${idea.title}
Summary: ${idea.summary || ''}
Target Market: ${idea.targetMarket || 'Unspecified'}

Existing Mind Map Nodes (avoid duplicates):
${existingLabels}

Focused Node:
Label: ${selectedNode.label}
Category: ${selectedNode.category}
Details: ${selectedNode.details || 'None'}

Task:
Generate 4 distinct, practical candidate options strictly in category "${category}" (${categoryGuidance[category]}), branching from "${selectedNode.label}".
Keep labels crisp (3-6 words) and details actionable (1-2 sentences). Set "category" to "${category}" on every option.
Also provide a 1-sentence strategicInsight explaining how these "${category}" options connect to the founder's profile and constraints.`;

    const parsed = await generateStructuredJson<{
      strategicInsight: string;
      options: { label: string; details: string; category: string }[];
    }>({
      prompt,
      thinkingLevel: ThinkingLevel.LOW,
      schemaDescription: `{
  "strategicInsight": "string",
  "options": [{ "label": "string", "details": "string", "category": "${category}" }]
}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          strategicInsight: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                details: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: ['strategy', 'channel', 'monetization', 'risk', 'pivot', 'skill_leverage'],
                },
              },
              required: ['label', 'details', 'category'],
            },
          },
        },
        required: ['strategicInsight', 'options'],
      },
      fallback: { strategicInsight: '', options: [] },
    });

    res.json({
      strategicInsight: parsed.strategicInsight || '',
      options: Array.isArray(parsed.options)
        ? parsed.options.slice(0, 6).map((opt) => ({
            label: opt.label,
            details: opt.details,
            category,
          }))
        : [],
    });
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/ai/apply-pivot', requireAuth, async (req, res) => {
  try {
    const {
      idea,
      founderProfile,
      nodes,
      requiredSkills,
      questions,
      validationReport,
      pivotDirection,
      language,
    } = req.body ?? {};

    if (!idea?.title || typeof pivotDirection !== 'string' || !pivotDirection.trim()) {
      res.status(400).json({ error: 'Idea context and pivot direction are required.' });
      return;
    }

    const mapSummary = Array.isArray(nodes)
      ? nodes
          .slice(0, 20)
          .map((n: { label: string; category: string; details?: string }) => `- [${n.category}] ${n.label}: ${n.details || ''}`)
          .join('\n')
      : '';

    const qaSummary = Array.isArray(questions)
      ? questions
          .slice(0, 10)
          .map((q: { question: string; answer?: string }) => `Q: ${q.question}\nA: ${q.answer || '(unanswered)'}`)
          .join('\n')
      : '';

    const reportContext = validationReport
      ? `Prior Validation Verdict: ${validationReport.verdict} (${validationReport.overallScore}/100)\nSummary: ${validationReport.executiveSummary || ''}`
      : 'No prior validation report.';

    const prompt = `You are a sharp venture architect helping a founder execute a strategic pivot so the business fits their skills, constraints, and market reality.

${formatLanguageDirective(language)}

${formatFounderContext(founderProfile)}

Original Business Idea:
Title: ${idea.title}
Summary: ${idea.summary || ''}
Target Market: ${idea.targetMarket || 'Unspecified'}

Original Mind Map:
${mapSummary || 'Root idea only'}

Original Required Skills:
${formatRequiredSkillsContext(requiredSkills)}

Original Validation Q&A:
${qaSummary || 'None'}

${reportContext}

Chosen Pivot Direction:
"${pivotDirection.trim().slice(0, 1200)}"

Generate a complete, cohesive pivoted venture blueprint:
1. title: clear, compelling pivoted business title
2. summary: concise 2-3 sentence summary of the pivoted model
3. targetMarket: specific refined customer segment
4. pivotRationale: 1-2 sentences explaining why this pivot improves founder-market fit and viability
5. nodes: 6 initial mind map branches covering skill_leverage, strategy, channel, monetization, risk, and pivot (crisp 3-6 word labels, 1-2 sentence details)
6. requiredSkills: 6 essential skills needed for this pivoted idea (category: Technical|Sales & Growth|Operations|Domain & Compliance|Finance & Strategy; importance: Critical|Important|Nice to Have; whyNeeded; matchedWithProfile boolean)
7. questions: 5 tailored validation questions for the pivoted concept (category: skill_fit|market|execution|unit_economics|risk; rationale; 3 suggestedOptions).`;

    const parsed = await generateStructuredJson<{
      title: string;
      summary: string;
      targetMarket: string;
      pivotRationale: string;
      nodes: { label: string; details: string; category: string }[];
      requiredSkills: {
        skill: string;
        category: string;
        importance: string;
        whyNeeded: string;
        matchedWithProfile: boolean;
      }[];
      questions: {
        question: string;
        rationale: string;
        category: string;
        suggestedOptions: string[];
      }[];
    }>({
      prompt,
      thinkingLevel: ThinkingLevel.MEDIUM,
      schemaDescription: `{
  "title": "string",
  "summary": "string",
  "targetMarket": "string",
  "pivotRationale": "string",
  "nodes": [{ "label": "string", "details": "string", "category": "strategy|channel|monetization|risk|pivot|skill_leverage" }],
  "requiredSkills": [{ "skill": "string", "category": "Technical|Sales & Growth|Operations|Domain & Compliance|Finance & Strategy", "importance": "Critical|Important|Nice to Have", "whyNeeded": "string", "matchedWithProfile": true }],
  "questions": [{ "question": "string", "rationale": "string", "category": "skill_fit|market|execution|unit_economics|risk", "suggestedOptions": ["string"] }]
}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          targetMarket: { type: Type.STRING },
          pivotRationale: { type: Type.STRING },
          nodes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                details: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: ['strategy', 'channel', 'monetization', 'risk', 'pivot', 'skill_leverage'],
                },
              },
              required: ['label', 'details', 'category'],
            },
          },
          requiredSkills: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                skill: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: [
                    'Technical',
                    'Sales & Growth',
                    'Operations',
                    'Domain & Compliance',
                    'Finance & Strategy',
                  ],
                },
                importance: {
                  type: Type.STRING,
                  enum: ['Critical', 'Important', 'Nice to Have'],
                },
                whyNeeded: { type: Type.STRING },
                matchedWithProfile: { type: Type.BOOLEAN },
              },
              required: ['skill', 'category', 'importance', 'whyNeeded', 'matchedWithProfile'],
            },
          },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                rationale: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: ['skill_fit', 'market', 'execution', 'unit_economics', 'risk'],
                },
                suggestedOptions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['question', 'rationale', 'category', 'suggestedOptions'],
            },
          },
        },
        required: ['title', 'summary', 'targetMarket', 'pivotRationale', 'nodes', 'requiredSkills', 'questions'],
      },
      fallback: {
        title: `${idea.title} (Pivot)`,
        summary: idea.summary || pivotDirection.trim(),
        targetMarket: idea.targetMarket || '',
        pivotRationale: pivotDirection.trim(),
        nodes: [],
        requiredSkills: [],
        questions: [],
      },
    });

    res.json(parsed);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/ai/generate-questions', requireAuth, async (req, res) => {
  try {
    const { idea, founderProfile, nodes, requiredSkills, existingQuestions, language } = req.body ?? {};
    if (!idea?.title) {
      res.status(400).json({ error: 'Idea context is required.' });
      return;
    }

    const mapSummary = Array.isArray(nodes)
      ? nodes.map((n: { label: string; category: string; details?: string }) => `- [${n.category}] ${n.label}: ${n.details || ''}`).join('\n')
      : '';

    const priorQA =
      Array.isArray(existingQuestions) && existingQuestions.length > 0
        ? existingQuestions
            .map((q: { question: string; answer?: string }) => `Q: ${q.question}\nA: ${q.answer || '(unanswered)'}`)
            .join('\n\n')
        : 'None yet.';

    const prompt = `You are a rigorous venture validation advisor. Your goal is to determine whether this business idea WILL WORK OR NOT specifically for THIS founder based on their skills, experience, passion, constraints, and which required skills they have marked DONE vs MISSING.

${formatLanguageDirective(language)}

${formatFounderContext(founderProfile)}

Required Skillset Checklist Status:
${formatRequiredSkillsContext(requiredSkills)}

Business Idea:
Title: ${idea.title}
Summary: ${idea.summary}
Target Market: ${idea.targetMarket || 'Not specified'}

Mind Map Brainstorm Context:
${mapSummary || 'Root idea only'}

Previous Q&A:
${priorQA}

Generate ${Array.isArray(existingQuestions) && existingQuestions.length > 0 ? '4 deeper follow-up' : '5 essential'} validation questions that uncover critical blind spots, missing required skills, customer willingness to pay, distribution feasibility, and passion endurance.
Do not repeat prior questions. For each question, include:
- category: one of skill_fit, market, execution, unit_economics, risk
- rationale: 1 short sentence explaining why this question affects whether the idea works for this founder
- suggestedOptions: 3 concise, realistic answer choices the user can tap or customize.`;

    const parsed = await generateStructuredJson({
      prompt,
      thinkingLevel: ThinkingLevel.MEDIUM,
      schemaDescription: `{
  "questions": [{ "question": "string", "rationale": "string", "category": "skill_fit|market|execution|unit_economics|risk", "suggestedOptions": ["string"] }]
}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                rationale: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: ['skill_fit', 'market', 'execution', 'unit_economics', 'risk'],
                },
                suggestedOptions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['question', 'rationale', 'category', 'suggestedOptions'],
            },
          },
        },
        required: ['questions'],
      },
      fallback: { questions: [] },
    });

    res.json(parsed);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/ai/compile-report', requireAuth, async (req, res) => {
  try {
    const { idea, founderProfile, nodes, requiredSkills, questions, language } = req.body ?? {};
    if (!idea?.title) {
      res.status(400).json({ error: 'Idea context is required.' });
      return;
    }

    const mapSummary = Array.isArray(nodes)
      ? nodes.map((n: { label: string; category: string; details?: string }) => `- [${n.category}] ${n.label}: ${n.details || ''}`).join('\n')
      : '';

    const qaSummary =
      Array.isArray(questions) && questions.length > 0
        ? questions
            .map((q: { question: string; answer?: string; category: string }) => `[${q.category}] Q: ${q.question}\nA: ${q.answer?.trim() || 'Not answered by founder'}`)
            .join('\n\n')
        : 'No Q&A answers provided yet.';

    const prompt = `You are a blunt, analytical venture committee lead. Evaluate whether this business idea WORKS OR NOT when combined with the founder's actual skills, experience, passion, constraints, and their Required Skillset completion checklist.

${formatLanguageDirective(language)}

CRITICAL REQUIREMENT: Your verdict and scores MUST explicitly combine market viability WITH founder-skill suitability and which required skills are DONE vs MISSING. Even a strong market idea must be rated NEEDS_PIVOT or DOES_NOT_WORK if critical required skills are marked MISSING/NOT DONE without a realistic path to bridge them—or highlight exactly how their completed skills/passion make it viable.

${formatFounderContext(founderProfile)}

Required Skillset Checklist (Marked by Founder):
${formatRequiredSkillsContext(requiredSkills)}

Business Idea:
Title: ${idea.title}
Summary: ${idea.summary}
Target Market: ${idea.targetMarket || 'Not specified'}

Mind Map Branches:
${mapSummary || 'None'}

Validation Q&A:
${qaSummary}

Deliver a comprehensive, honest, structured validation report:
- verdict: "WORKS" (viable & strong founder fit), "NEEDS_PIVOT" (promising core but requires adjustment in scope/channel/model or skill bridging), or "DOES_NOT_WORK" (unviable economics or severe founder-skill mismatch)
- verdictHeadline: direct 1-sentence conclusion answering if it works for this founder and why
- overallScore (0-100 integer)
- skillFitScore (0-100 integer)
- marketViabilityScore (0-100 integer)
- executionReadinessScore (0-100 integer)
- executiveSummary: 2-3 clear sentences synthesizing the business case, required skillset readiness, and founder fit
- skillAlignmentAnalysis: matchingStrengths (2-4 items), criticalGaps (2-4 items referencing missing required skills), passionSustainability (1-2 sentences), founderAdvantageSummary (1-2 sentences)
- riskAnalysis: 3-5 concrete risks with severity (High/Medium/Low) and specific mitigation
- actionableNextSteps: 4-5 concrete validation steps with timeframe (e.g. "Days 1-3", "Week 2") and expectedOutcome
- pivotRecommendations: 2-3 concrete pivot options tailored to the founder's skills.`;

    const parsed = await generateStructuredJson({
      prompt,
      thinkingLevel: ThinkingLevel.HIGH,
      schemaDescription: `{
  "verdict": "WORKS|NEEDS_PIVOT|DOES_NOT_WORK",
  "verdictHeadline": "string",
  "overallScore": 0,
  "skillFitScore": 0,
  "marketViabilityScore": 0,
  "executionReadinessScore": 0,
  "executiveSummary": "string",
  "skillAlignmentAnalysis": {
    "matchingStrengths": ["string"],
    "criticalGaps": ["string"],
    "passionSustainability": "string",
    "founderAdvantageSummary": "string"
  },
  "riskAnalysis": [{ "risk": "string", "severity": "High|Medium|Low", "mitigation": "string" }],
  "actionableNextSteps": [{ "step": "string", "timeframe": "string", "expectedOutcome": "string" }],
  "pivotRecommendations": ["string"]
}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          verdict: {
            type: Type.STRING,
            enum: ['WORKS', 'NEEDS_PIVOT', 'DOES_NOT_WORK'],
          },
          verdictHeadline: { type: Type.STRING },
          overallScore: { type: Type.INTEGER },
          skillFitScore: { type: Type.INTEGER },
          marketViabilityScore: { type: Type.INTEGER },
          executionReadinessScore: { type: Type.INTEGER },
          executiveSummary: { type: Type.STRING },
          skillAlignmentAnalysis: {
            type: Type.OBJECT,
            properties: {
              matchingStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              criticalGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
              passionSustainability: { type: Type.STRING },
              founderAdvantageSummary: { type: Type.STRING },
            },
            required: ['matchingStrengths', 'criticalGaps', 'passionSustainability', 'founderAdvantageSummary'],
          },
          riskAnalysis: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                risk: { type: Type.STRING },
                severity: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                mitigation: { type: Type.STRING },
              },
              required: ['risk', 'severity', 'mitigation'],
            },
          },
          actionableNextSteps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                step: { type: Type.STRING },
                timeframe: { type: Type.STRING },
                expectedOutcome: { type: Type.STRING },
              },
              required: ['step', 'timeframe', 'expectedOutcome'],
            },
          },
          pivotRecommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'verdict',
          'verdictHeadline',
          'overallScore',
          'skillFitScore',
          'marketViabilityScore',
          'executionReadinessScore',
          'executiveSummary',
          'skillAlignmentAnalysis',
          'riskAnalysis',
          'actionableNextSteps',
          'pivotRecommendations',
        ],
      },
      fallback: {},
    });

    res.json(parsed);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/ai/lean-canvas', requireAuth, async (req, res) => {
  try {
    const { idea, founderProfile, nodes, requiredSkills, validationReport, currentCanvas, refineInstruction, language } = req.body ?? {};
    if (!idea?.title) {
      res.status(400).json({ error: 'Idea context is required.' });
      return;
    }

    const mapSummary = Array.isArray(nodes)
      ? nodes.map((n: { label: string; category: string }) => `- [${n.category}] ${n.label}`).join('\n')
      : '';

    const reportContext = validationReport
      ? `Validation Verdict: ${validationReport.verdict} (${validationReport.overallScore}/100) — ${validationReport.verdictHeadline}`
      : 'No validation report compiled yet.';

    const refineContext =
      currentCanvas && refineInstruction
        ? `\nExisting Lean Canvas:\n${JSON.stringify(currentCanvas, null, 2)}\n\nUser Refinement Request: ${refineInstruction}\nUpdate the Lean Canvas accordingly while keeping strong coherence across all 9 blocks.`
        : '';

    const prompt = `You are a Lean Startup strategist creating a sharp, actionable 9-block Business Lean Canvas (Ash Maurya framework).
Ground the Solution, Channels, Cost Structure, and especially the Unfair Advantage directly in the founder's real skills, completed skillset checklist, experience, passion, and constraints.

${formatLanguageDirective(language)}

${formatFounderContext(founderProfile)}

Required Skillset Checklist:
${formatRequiredSkillsContext(requiredSkills)}

Business Idea:
Title: ${idea.title}
Summary: ${idea.summary}
Target Market: ${idea.targetMarket || 'To be focused'}

Mind Map Strategy Nodes:
${mapSummary || 'None'}

${reportContext}
${refineContext}

Keep each bullet crisp, concrete, and non-generic (avoid buzzwords).`;

    const parsed = await generateStructuredJson({
      prompt,
      thinkingLevel: ThinkingLevel.MEDIUM,
      schemaDescription: `{
  "problem": ["string"],
  "customerSegments": ["string"],
  "uniqueValueProposition": "string",
  "solution": ["string"],
  "channels": ["string"],
  "revenueStreams": ["string"],
  "costStructure": ["string"],
  "keyMetrics": ["string"],
  "unfairAdvantage": "string",
  "strategicDirectionSummary": "string"
}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          problem: { type: Type.ARRAY, items: { type: Type.STRING } },
          customerSegments: { type: Type.ARRAY, items: { type: Type.STRING } },
          uniqueValueProposition: { type: Type.STRING },
          solution: { type: Type.ARRAY, items: { type: Type.STRING } },
          channels: { type: Type.ARRAY, items: { type: Type.STRING } },
          revenueStreams: { type: Type.ARRAY, items: { type: Type.STRING } },
          costStructure: { type: Type.ARRAY, items: { type: Type.STRING } },
          keyMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
          unfairAdvantage: { type: Type.STRING },
          strategicDirectionSummary: { type: Type.STRING },
        },
        required: [
          'problem',
          'customerSegments',
          'uniqueValueProposition',
          'solution',
          'channels',
          'revenueStreams',
          'costStructure',
          'keyMetrics',
          'unfairAdvantage',
          'strategicDirectionSummary',
        ],
      },
      fallback: {},
    });

    res.json(parsed);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/ai/chat', requireAuth, async (req, res) => {
  try {
    const {
      idea,
      founderProfile,
      nodes,
      requiredSkills,
      validationReport,
      leanCanvas,
      history,
      message,
      language,
    } = req.body ?? {};

    if (!idea?.title || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Idea context and a chat message are required.' });
      return;
    }

    const mapSummary = Array.isArray(nodes)
      ? nodes
          .slice(0, 35)
          .map((n: { label: string; category: string; details?: string }) => `- [${n.category}] ${n.label}${n.details ? `: ${n.details}` : ''}`)
          .join('\n')
      : 'None yet';

    const reportSummary = validationReport
      ? `Validation Verdict: ${validationReport.verdict} (${validationReport.overallScore}/100) — ${validationReport.verdictHeadline}`
      : 'No validation report compiled yet.';

    const canvasSummary = leanCanvas
      ? `Lean Canvas UVP: ${leanCanvas.uniqueValueProposition || 'N/A'} | Unfair Advantage: ${leanCanvas.unfairAdvantage || 'N/A'}`
      : 'Lean Canvas not generated yet.';

    const systemInstruction = `You are BranchOut AI Strategist, a practical, candid startup advisor interacting directly with a founder.
Always ground every answer in the founder's specific skills, experience, passion, and constraints combined with their business idea.

${formatLanguageDirective(language)}

${formatFounderContext(founderProfile)}

Business Idea:
Title: ${idea.title}
Summary: ${idea.summary}
Target Market: ${idea.targetMarket || 'Unspecified'}

Required Skillset Checklist:
${formatRequiredSkillsContext(requiredSkills)}

Mind Map Nodes:
${mapSummary}

${reportSummary}
${canvasSummary}

Respond clearly and concisely in plain actionable language (2-4 short paragraphs or crisp bullets inside "reply").
Also suggest 1-3 concrete Mind Map branches ("suggestedBranches") that the user can optionally add to their Mind Map if relevant.`;

    const formattedHistory = Array.isArray(history)
      ? history
          .filter(
            (m: { role?: string; text?: string }) =>
              (m?.role === 'user' || m?.role === 'model') && typeof m?.text === 'string' && m.text.trim()
          )
          .slice(-16)
          .map((m: { role: 'user' | 'model'; text: string }) => ({
            role: (m.role === 'model' ? 'assistant' : 'user') as 'user' | 'assistant',
            content: m.text.slice(0, 4000),
          }))
      : [];

    const parsed = await generateStructuredJson<{
      reply: string;
      suggestedBranches: { label: string; details: string; category: string }[];
    }>({
      prompt: message.trim().slice(0, 4000),
      systemInstruction,
      history: formattedHistory,
      thinkingLevel: ThinkingLevel.LOW,
      schemaDescription: `{
  "reply": "string",
  "suggestedBranches": [{ "label": "string", "details": "string", "category": "strategy|channel|monetization|risk|pivot|skill_leverage" }]
}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: { type: Type.STRING },
          suggestedBranches: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                details: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: ['strategy', 'channel', 'monetization', 'risk', 'pivot', 'skill_leverage'],
                },
              },
              required: ['label', 'details', 'category'],
            },
          },
        },
        required: ['reply', 'suggestedBranches'],
      },
      fallback: {
        reply: 'Unable to generate a response.',
        suggestedBranches: [],
      },
    });

    res.json({
      reply: parsed.reply || '',
      suggestedBranches: Array.isArray(parsed.suggestedBranches) ? parsed.suggestedBranches.slice(0, 3) : [],
    });
  } catch (err) {
    handleApiError(res, err);
  }
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';
  const server = http.createServer(app);

  if (!isProd) {
    const enableHmr =
      process.env.ENABLE_HMR === 'true' && process.env.DISABLE_HMR !== 'true';
    if (!enableHmr) {
      process.env.DISABLE_HMR = 'true';
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: enableHmr ? { server } : false,
        hmr: enableHmr ? { server } : false,
        watch: enableHmr ? {} : null,
      },
      appType: 'spa',
    });
    if (!enableHmr) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed) return next();
          const code = transformed.code
            .replace(/await\s+wsTransport\.connect\([^)]*\);/g, 'return;')
            .replace(/await\s+wsTransport\.disconnect\(\);/g, 'return;')
            .replace(/wsTransport\.send\([^)]*\);/g, 'return;');
          res.status(200).type('application/javascript').send(code);
        } catch (err) {
          next(err);
        }
      });
    }
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    const meta = getDatabaseMeta();
    console.log(
      `BranchOut server listening on http://0.0.0.0:${PORT} (DB: ${meta.dbFileName}, schema v${meta.schemaVersion})`
    );
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, syncing database and shutting down...`);
    const forceTimer = setTimeout(() => {
      closeDatabase();
      process.exit(0);
    }, 5000);
    forceTimer.unref();

    server.close(() => {
      closeDatabase();
      clearTimeout(forceTimer);
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer();
