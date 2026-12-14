import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  authenticateUserInDb,
  closeDatabase,
  createSessionForUser,
  createUserInDb,
  db,
  deleteFounderProfileInDb,
  deleteIdeaFromDb,
  deleteSessionByToken,
  exportUserWorkspaceBundle,
  getActiveIdeaIdFromDb,
  getAllIdeasFromDb,
  getAppPreferencesFromDb,
  getDatabaseMeta,
  getFounderProfileByIdFromDb,
  getFounderProfileFromDb,
  getFounderProfilesFromDb,
  getIdeaByIdFromDb,
  getUserByEmailInDb,
  getUserBySessionToken,
  importUserWorkspaceBundle,
  saveAppPreferencesToDb,
  setActiveIdeaIdInDb,
  syncDatabase,
  upsertFounderProfileInDb,
  upsertIdeaToDb,
  type StoredAppPreferences,
  type StoredIdeaRecord,
  type StoredNamedFounderProfile,
  type StoredUser,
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

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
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

function handleApiError(res: express.Response, err: unknown) {
  console.error('Server error:', err);
  const msg = err instanceof Error ? err.message : String(err);
  if (msg === 'GEMINI_API_KEY_MISSING') {
    res.status(500).json({
      error: 'Gemini API key is not configured. Please verify GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error: 'Gemini quota limit reached. Please try again shortly or check your API key quota in Settings > Secrets.',
    });
    return;
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    res.status(403).json({
      error: 'Gemini API key was rejected. Please verify your key in Settings > Secrets.',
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

function formatMindMapHierarchy(nodes: unknown): string {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return 'Root concept only.';
  }
  const list = nodes as {
    id?: string;
    parentId?: string | null;
    label?: string;
    category?: string;
    details?: string;
  }[];
  const byId = new Map(list.map((n) => [n.id, n]));
  const getDepth = (node: typeof list[number]): number => {
    let depth = 0;
    let cur = node;
    const seen = new Set<string>();
    while (cur.parentId && !seen.has(cur.id || '')) {
      if (cur.id) seen.add(cur.id);
      const parent = byId.get(cur.parentId);
      if (!parent) break;
      depth += 1;
      cur = parent;
    }
    return depth;
  };
  return list
    .map((n) => {
      const depth = getDepth(n);
      const parent = n.parentId ? byId.get(n.parentId) : null;
      const roleTag =
        depth === 0
          ? 'Core Concept'
          : depth === 1
            ? 'Core Pillar'
            : `Sub-Node under "${parent?.label || 'Branch'}"`;
      return `${'  '.repeat(Math.min(depth, 3))}- [${n.category || 'strategy'} | ${roleTag}] ${n.label || ''}${n.details ? `: ${n.details}` : ''}`;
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

app.post('/api/auth/register', (req, res) => {
  try {
    const { name, email, password } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    const existing = getUserByEmailInDb(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const user = createUserInDb({ name, email, password });
    const token = createSessionForUser(user.id);
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user });
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const user = authenticateUserInDb(email, password);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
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
  res.json({ user: req.authUser });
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

    const ai = getGeminiClient();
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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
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
      },
    });

    const parsed = JSON.parse((response.text ?? '{"nodes":[],"requiredSkills":[]}').trim());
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

    const ai = getGeminiClient();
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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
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
      },
    });

    const parsed = JSON.parse((response.text ?? '{"requiredSkills":[]}').trim());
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

    const ai = getGeminiClient();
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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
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
      },
    });

    const parsed = JSON.parse((response.text ?? '{"strategicInsight":"","children":[]}').trim());
    res.json(parsed);
  } catch (err) {
    handleApiError(res, err);
  }
});

app.post('/api/ai/category-options', requireAuth, async (req, res) => {
  try {
    const { idea, founderProfile, selectedNode, allNodes, category, language } = req.body ?? {};
    const validCategories = [
      'skill_leverage',
      'strategy',
      'channel',
      'monetization',
      'pivot',
      'risk',
    ] as const;
    if (!idea?.title || !selectedNode?.label || !validCategories.includes(category)) {
      res.status(400).json({ error: 'Idea context, selected node, and valid category are required.' });
      return;
    }

    const ai = getGeminiClient();
    const hierarchy = formatMindMapHierarchy(allNodes);

    const categoryGuidance: Record<string, string> = {
      skill_leverage:
        'Generate 5 distinct ways the founder can directly turn their specific skills, industry experience, or passion into an unfair execution advantage attached to this node.',
      strategy:
        'Generate 5 distinct product wedges, positioning choices, or go-to-market execution strategies attached to this node.',
      channel:
        'Generate 5 concrete customer acquisition, partnership, community, or outbound distribution channels tailored to the founder’s constraints.',
      monetization:
        'Generate 5 realistic pricing models, packaging tiers, or revenue mechanisms suited to this target customer.',
      pivot:
        'Generate 5 bold yet practical pivot angles, niche focuses, or business-model shifts branching from this node.',
      risk:
        'Generate 5 specific operational, market, unit-economics, or founder-skill risks and blind spots branching from this node.',
    };

    const prompt = `You are a pragmatic startup strategist helping a founder pick concrete options to add to their business Mind Map.

${formatLanguageDirective(language)}

${formatFounderContext(founderProfile)}

Business Idea: ${idea.title}
Summary: ${idea.summary}
Target Market: ${idea.targetMarket || 'Unspecified'}

Existing Mind Map Hierarchy:
${hierarchy}

Parent Node Where Selected Options Will Attach:
Label: ${selectedNode.label}
Category: ${selectedNode.category}
Details: ${selectedNode.details || 'None'}

Requested Option Category: ${category}
Directive: ${categoryGuidance[category]}

Generate exactly 5 distinct, non-overlapping candidate nodes in category "${category}" so the user can select one or more to add to the Mind Map.
Avoid duplicating existing nodes. Keep labels crisp (3-6 words) and details practical (1-2 sentences).
Also provide a 1-sentence strategicInsight explaining how these "${category}" options align with the founder's profile.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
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
                    enum: ['skill_leverage', 'strategy', 'channel', 'monetization', 'pivot', 'risk'],
                  },
                },
                required: ['label', 'details', 'category'],
              },
            },
          },
          required: ['strategicInsight', 'options'],
        },
      },
    });

    const parsed = parseGeminiJson<{
      strategicInsight?: string;
      options?: { label: string; details: string; category: string }[];
    }>(response.text, { strategicInsight: '', options: [] });

    res.json({
      strategicInsight: parsed.strategicInsight || '',
      options: Array.isArray(parsed.options)
        ? parsed.options.map((opt) => ({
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
      res.status(400).json({ error: 'Idea context and chosen pivot direction are required.' });
      return;
    }

    const ai = getGeminiClient();
    const hierarchy = formatMindMapHierarchy(nodes);
    const qaSummary =
      Array.isArray(questions) && questions.length > 0
        ? questions
            .filter((q: { answer?: string }) => q.answer && q.answer.trim())
            .map((q: { question: string; answer?: string; category: string }) => `[${q.category}] Q: ${q.question}\nA: ${q.answer}`)
            .join('\n\n')
        : 'No answered Q&A yet.';

    const reportContext = validationReport
      ? [
          `Prior Verdict: ${validationReport.verdict} — ${validationReport.verdictHeadline}`,
          `Scores: Overall ${validationReport.overallScore}/100 | Skill Fit ${validationReport.skillFitScore}/100 | Market ${validationReport.marketViabilityScore}/100 | Execution ${validationReport.executionReadinessScore}/100`,
          `Executive Summary: ${validationReport.executiveSummary}`,
          `Matching Strengths: ${(validationReport.skillAlignmentAnalysis?.matchingStrengths || []).join('; ')}`,
          `Critical Skill/Resource Gaps to Solve: ${(validationReport.skillAlignmentAnalysis?.criticalGaps || []).join('; ')}`,
          `Key Risks to Mitigate: ${(validationReport.riskAnalysis || []).map((r: { risk: string; severity: string }) => `[${r.severity}] ${r.risk}`).join('; ')}`,
          `Prior Pivot Recommendations: ${(validationReport.pivotRecommendations || []).join('; ')}`,
        ].join('\n')
      : 'No prior validation report compiled.';

    const prompt = `You are a senior startup turnaround and venture architect.
The founder has reviewed the prior validation analysis and decided to PIVOT this business concept.
Your job is to synthesize ALL prior analysis findings (scores, skill gaps, risks, Q&A answers, Mind Map insights) with the founder's real profile and chosen pivot direction to create a comprehensive, stronger pivoted business concept.

${formatLanguageDirective(language)}

${formatFounderContext(founderProfile)}

Original Idea:
Title: ${idea.title}
Summary: ${idea.summary}
Target Market: ${idea.targetMarket || 'Unspecified'}

Prior Required Skillset Checklist:
${formatRequiredSkillsContext(requiredSkills)}

Prior Mind Map Context:
${hierarchy}

Prior Answered Q&A:
${qaSummary}

Prior Validation Analysis Results:
${reportContext}

Chosen Pivot Direction from Founder:
${pivotDirection.trim()}

Deliver a complete, deeply grounded pivoted concept package:
1. title: sharp new pivoted concept title (3-7 words)
2. summary: 2-3 clear sentences explaining the pivoted offer, target workflow, and how it fixes the prior weaknesses
3. targetMarket: specific, reachable early-adopter segment for the pivot
4. pivotRationale: 2-3 sentences summarizing what changed from the original validation analysis and why founder fit / economics are stronger now
5. nodes: 6 comprehensive Mind Map core pillars (covering skill_leverage, strategy, channel, monetization, risk, pivot) reflecting the pivoted direction and prior insights
6. requiredSkills: 6 concrete skills required to execute the pivoted business (with matchedWithProfile evaluated against the founder profile)
7. questions: 4 targeted validation Q&A questions (with rationale, category, and 3 suggestedOptions each) to validate the new pivot's critical assumptions.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseMimeType: 'application/json',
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
      },
    });

    const parsed = parseGeminiJson(response.text, {});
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

    const ai = getGeminiClient();
    const mapSummary = formatMindMapHierarchy(nodes);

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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseMimeType: 'application/json',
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
      },
    });

    const parsed = JSON.parse((response.text ?? '{"questions":[]}').trim());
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

    const ai = getGeminiClient();
    const mapSummary = formatMindMapHierarchy(nodes);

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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
        responseMimeType: 'application/json',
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
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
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

    const ai = getGeminiClient();
    const mapSummary = formatMindMapHierarchy(nodes);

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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseMimeType: 'application/json',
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
      },
    });

    const parsed = parseGeminiJson(response.text, {});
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

    const ai = getGeminiClient();
    const mapSummary = formatMindMapHierarchy(Array.isArray(nodes) ? nodes.slice(0, 35) : []);

    const reportSummary = validationReport
      ? `Validation Verdict: ${validationReport.verdict} (${validationReport.overallScore}/100) — ${validationReport.verdictHeadline}`
      : 'No validation report compiled yet.';

    const canvasSummary = leanCanvas
      ? `Lean Canvas UVP: ${leanCanvas.uniqueValueProposition || 'N/A'} | Unfair Advantage: ${leanCanvas.unfairAdvantage || 'N/A'}`
      : 'Lean Canvas not generated yet.';

    const systemInstruction = `You are BranchOut Gemini Strategist, a practical, candid startup advisor interacting directly with a founder.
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
            role: m.role,
            parts: [{ text: m.text.slice(0, 4000) }],
          }))
      : [];

    const chat = ai.chats.create({
      model: 'gemini-4-hydrogen',
      history: formattedHistory,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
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
      },
    });

    const response = await chat.sendMessage({
      message: message.trim().slice(0, 4000),
    });

    const parsed = parseGeminiJson<{
      reply: string;
      suggestedBranches: { label: string; details: string; category: string }[];
    }>(response.text, {
      reply: response.text || 'Unable to generate a response.',
      suggestedBranches: [],
    });

    res.json({
      reply: parsed.reply || '',
      suggestedBranches: Array.isArray(parsed.suggestedBranches) ? parsed.suggestedBranches.slice(0, 3) : [],
    });
  } catch (err) {
    handleApiError(res, err);
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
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
