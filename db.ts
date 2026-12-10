import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface StoredFounderProfile {
  skills: string[];
  experience: string;
  passion: string;
  constraints: string;
  updatedAt: string;
}

export interface StoredNamedFounderProfile extends StoredFounderProfile {
  id: string;
  name: string;
  roleLabel: string;
  isDefault: boolean;
  createdAt: string;
}

export interface StoredAppPreferences {
  language: 'en' | 'id';
  defaultAutoExpand: boolean;
  defaultProfileMode: 'single' | 'combine_all';
  defaultMobileMapView: 'canvas' | 'list';
  strictConstraintsInAi: boolean;
  compactHistoryCards: boolean;
}

export interface StoredIdeaRecord {
  id: string;
  title: string;
  summary: string;
  targetMarket: string;
  createdAt: string;
  updatedAt: string;
  userPreference: 'unmarked' | 'works' | 'pivot' | 'not_viable';
  userNotes: string;
  profileContext?: unknown | null;
  requiredSkills: unknown[];
  mindMap: {
    nodes: unknown[];
    edges: unknown[];
  };
  qaSession: {
    questions: unknown[];
  };
  validationReport: unknown | null;
  leanCanvas: unknown | null;
  chatHistory?: unknown[];
}

export const DEFAULT_APP_PREFERENCES: StoredAppPreferences = {
  language: 'en',
  defaultAutoExpand: true,
  defaultProfileMode: 'single',
  defaultMobileMapView: 'canvas',
  strictConstraintsInAi: true,
  compactHistoryCards: false,
};

export const SCHEMA_VERSION = 3;

const rawDbPath = (process.env.DATABASE_PATH || process.env.database_path || '').trim();
const DEFAULT_DB_PATH = path.resolve(process.cwd(), 'data', 'branchout.db');

function resolveDatabasePath(input: string): string {
  if (!input) return DEFAULT_DB_PATH;
  const resolved = path.resolve(input);
  const isExistingDir = fs.existsSync(resolved) && fs.statSync(resolved).isDirectory();
  if (isExistingDir || input.endsWith('/') || input.endsWith('\\') || !path.extname(resolved)) {
    return path.join(resolved, 'branchout.db');
  }
  return resolved;
}

const DB_PATH = resolveDatabasePath(rawDbPath);
const DB_DIR = path.dirname(DB_PATH);
const LEGACY_DB_PATH = path.resolve(DB_DIR, 'ventureatlas.db');

fs.mkdirSync(DB_DIR, { recursive: true });

if (!fs.existsSync(DB_PATH) && fs.existsSync(LEGACY_DB_PATH) && DB_PATH !== LEGACY_DB_PATH) {
  try {
    const legacyDb = new DatabaseSync(LEGACY_DB_PATH);
    legacyDb.exec('PRAGMA busy_timeout = 5000;');
    legacyDb.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    legacyDb.exec(`VACUUM INTO '${DB_PATH.replace(/'/g, "''")}'`);
    legacyDb.close();
  } catch (err) {
    console.warn('Legacy DB migration skipped:', err);
  }
}

export const db = new DatabaseSync(DB_PATH);

let lastSyncedAt = new Date().toISOString();

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA busy_timeout = 5000;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

function tableHasColumn(tableName: string, columnName: string): boolean {
  const rows = db.prepare(`PRAGMA table_info(${tableName})`).all() as { name: string }[];
  return rows.some((r) => r.name === columnName);
}

function tableExists(tableName: string): boolean {
  const row = db
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`)
    .get(tableName) as { name: string } | undefined;
  return Boolean(row);
}

// Migrate or initialize user-scoped tables cleanly
function initUserScopedTables() {
  // 1. Legacy single founder_profile table (kept for migration compatibility)
  if (!tableExists('founder_profile')) {
    db.exec(`
      CREATE TABLE founder_profile (
        user_id TEXT PRIMARY KEY,
        skills_json TEXT NOT NULL DEFAULT '[]',
        experience TEXT NOT NULL DEFAULT '',
        passion TEXT NOT NULL DEFAULT '',
        constraints TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);
  } else if (!tableHasColumn('founder_profile', 'user_id')) {
    const legacyRow = db
      .prepare(
        `SELECT skills_json, experience, passion, constraints, updated_at FROM founder_profile LIMIT 1`
      )
      .get() as
      | {
          skills_json: string;
          experience: string;
          passion: string;
          constraints: string;
          updated_at: string;
        }
      | undefined;

    db.exec(`DROP TABLE founder_profile;`);
    db.exec(`
      CREATE TABLE founder_profile (
        user_id TEXT PRIMARY KEY,
        skills_json TEXT NOT NULL DEFAULT '[]',
        experience TEXT NOT NULL DEFAULT '',
        passion TEXT NOT NULL DEFAULT '',
        constraints TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL
      );
    `);
    if (legacyRow) {
      db.prepare(
        `INSERT INTO founder_profile (user_id, skills_json, experience, passion, constraints, updated_at)
         VALUES ('', ?, ?, ?, ?, ?)`
      ).run(
        legacyRow.skills_json,
        legacyRow.experience,
        legacyRow.passion,
        legacyRow.constraints,
        legacyRow.updated_at
      );
    }
  }

  // 1b. Multi-profile table
  if (!tableExists('founder_profiles')) {
    db.exec(`
      CREATE TABLE founder_profiles (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        role_label TEXT NOT NULL DEFAULT '',
        skills_json TEXT NOT NULL DEFAULT '[]',
        experience TEXT NOT NULL DEFAULT '',
        passion TEXT NOT NULL DEFAULT '',
        constraints TEXT NOT NULL DEFAULT '',
        is_default INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_founder_profiles_user ON founder_profiles(user_id, is_default DESC, updated_at DESC);
    `);
  }

  // 2. ideas
  if (!tableExists('ideas')) {
    db.exec(`
      CREATE TABLE ideas (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        target_market TEXT NOT NULL DEFAULT '',
        user_preference TEXT NOT NULL DEFAULT 'unmarked',
        user_notes TEXT NOT NULL DEFAULT '',
        profile_context_json TEXT,
        required_skills_json TEXT NOT NULL DEFAULT '[]',
        mind_map_json TEXT NOT NULL,
        qa_session_json TEXT NOT NULL DEFAULT '{"questions":[]}',
        validation_report_json TEXT,
        lean_canvas_json TEXT,
        chat_history_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_ideas_user_updated ON ideas(user_id, updated_at DESC);
    `);
  } else {
    if (!tableHasColumn('ideas', 'user_id')) {
      db.exec(`ALTER TABLE ideas ADD COLUMN user_id TEXT NOT NULL DEFAULT '';`);
      db.exec(`CREATE INDEX IF NOT EXISTS idx_ideas_user_updated ON ideas(user_id, updated_at DESC);`);
    }
    if (!tableHasColumn('ideas', 'profile_context_json')) {
      db.exec(`ALTER TABLE ideas ADD COLUMN profile_context_json TEXT;`);
    }
    if (!tableHasColumn('ideas', 'chat_history_json')) {
      db.exec(`ALTER TABLE ideas ADD COLUMN chat_history_json TEXT NOT NULL DEFAULT '[]';`);
    }
  }

  // 3. app_state
  if (!tableExists('app_state')) {
    db.exec(`
      CREATE TABLE app_state (
        user_id TEXT NOT NULL,
        key TEXT NOT NULL,
        value TEXT,
        PRIMARY KEY (user_id, key)
      );
    `);
  } else if (!tableHasColumn('app_state', 'user_id')) {
    db.exec(`DROP TABLE app_state;`);
    db.exec(`
      CREATE TABLE app_state (
        user_id TEXT NOT NULL,
        key TEXT NOT NULL,
        value TEXT,
        PRIMARY KEY (user_id, key)
      );
    `);
  }
  db.exec(`PRAGMA user_version = ${SCHEMA_VERSION};`);
}

initUserScopedTables();

export function syncDatabase(): { ok: boolean; syncedAt: string } {
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  lastSyncedAt = new Date().toISOString();
  return { ok: true, syncedAt: lastSyncedAt };
}

export function closeDatabase(): void {
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // ignore checkpoint errors during teardown
  }
  try {
    db.close();
  } catch {
    // ignore already-closed errors
  }
}

export function getDatabaseMeta() {
  const row = db.prepare('PRAGMA user_version').get() as { user_version?: number } | undefined;
  return {
    schemaVersion: Number(row?.user_version ?? SCHEMA_VERSION),
    dbFileName: path.basename(DB_PATH),
    lastSyncedAt,
  };
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ==================== Auth & Sessions ====================

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function countUsersInDb(): number {
  const row = db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number };
  return Number(row?.cnt || 0);
}

export function createUserInDb(params: {
  email: string;
  name: string;
  password: string;
}): StoredUser {
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanName = params.name.trim().slice(0, 100);
  const id = `usr_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();
  const passwordHash = hashPassword(params.password);

  const isFirstUser = countUsersInDb() === 0;

  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, normalizedEmail, cleanName, passwordHash, now);

  // Claim any pre-auth legacy rows for the very first registered user
  if (isFirstUser) {
    db.prepare(`UPDATE founder_profile SET user_id = ? WHERE user_id = ''`).run(id);
    db.prepare(`UPDATE ideas SET user_id = ? WHERE user_id = ''`).run(id);
  }

  return { id, email: normalizedEmail, name: cleanName, createdAt: now };
}

export function authenticateUserInDb(email: string, password: string): StoredUser | null {
  const normalizedEmail = email.trim().toLowerCase();
  const row = db
    .prepare(
      `SELECT id, email, name, password_hash, created_at FROM users WHERE email = ?`
    )
    .get(normalizedEmail) as
    | { id: string; email: string; name: string; password_hash: string; created_at: string }
    | undefined;

  if (!row) return null;
  if (!verifyPassword(password, row.password_hash)) return null;

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: row.created_at,
  };
}

export function getUserByEmailInDb(email: string): StoredUser | null {
  const normalizedEmail = email.trim().toLowerCase();
  const row = db
    .prepare(`SELECT id, email, name, created_at FROM users WHERE email = ?`)
    .get(normalizedEmail) as
    | { id: string; email: string; name: string; created_at: string }
    | undefined;

  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: row.created_at,
  };
}

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_RENEW_THRESHOLD_MS = 15 * 24 * 60 * 60 * 1000;

export function createSessionForUser(userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_MS);

  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(tokenHash, userId, expires.toISOString(), now.toISOString());

  return rawToken;
}

export function getUserBySessionToken(rawToken: string): StoredUser | null {
  if (!rawToken || rawToken.length < 16) return null;
  const tokenHash = hashSessionToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | { id: string; email: string; name: string; created_at: string; expires_at: string }
    | undefined;

  if (!row) return null;
  const expiresAtMs = new Date(row.expires_at).getTime();
  if (expiresAtMs <= Date.now()) {
    db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
    return null;
  }

  if (expiresAtMs - Date.now() < SESSION_RENEW_THRESHOLD_MS) {
    const nextExpiry = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    db.prepare(`UPDATE sessions SET expires_at = ? WHERE token_hash = ?`).run(nextExpiry, tokenHash);
  }

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: row.created_at,
  };
}

export function deleteSessionByToken(rawToken: string): void {
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
}

// ==================== Multi-Profile Data Access ====================

function rowToNamedProfile(row: Record<string, unknown>): StoredNamedFounderProfile {
  return {
    id: String(row.id),
    name: String(row.name || 'Founder Profile'),
    roleLabel: String(row.role_label || ''),
    skills: safeJsonParse<string[]>(row.skills_json, []),
    experience: String(row.experience || ''),
    passion: String(row.passion || ''),
    constraints: String(row.constraints || ''),
    isDefault: Number(row.is_default || 0) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function getFounderProfilesFromDb(userId: string): StoredNamedFounderProfile[] {
  let rows = db
    .prepare(
      `SELECT id, name, role_label, skills_json, experience, passion, constraints,
              is_default, created_at, updated_at
       FROM founder_profiles
       WHERE user_id = ?
       ORDER BY is_default DESC, updated_at DESC`
    )
    .all(userId) as Record<string, unknown>[];

  // Auto-migrate legacy single founder_profile row if founder_profiles is empty
  if (rows.length === 0) {
    const legacy = db
      .prepare(
        `SELECT skills_json, experience, passion, constraints, updated_at
         FROM founder_profile WHERE user_id = ?`
      )
      .get(userId) as
      | {
          skills_json: string;
          experience: string;
          passion: string;
          constraints: string;
          updated_at: string;
        }
      | undefined;

    if (legacy) {
      const migratedId = `prof_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
      const now = legacy.updated_at || new Date().toISOString();
      db.prepare(
        `INSERT INTO founder_profiles (
           id, user_id, name, role_label, skills_json, experience, passion, constraints,
           is_default, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
      ).run(
        migratedId,
        userId,
        'Primary Founder Profile',
        'General Background',
        legacy.skills_json || '[]',
        legacy.experience || '',
        legacy.passion || '',
        legacy.constraints || '',
        now,
        now
      );

      rows = db
        .prepare(
          `SELECT id, name, role_label, skills_json, experience, passion, constraints,
                  is_default, created_at, updated_at
           FROM founder_profiles
           WHERE user_id = ?
           ORDER BY is_default DESC, updated_at DESC`
        )
        .all(userId) as Record<string, unknown>[];
    }
  }

  return rows.map(rowToNamedProfile);
}

export function getFounderProfileByIdFromDb(
  userId: string,
  id: string
): StoredNamedFounderProfile | null {
  const row = db
    .prepare(
      `SELECT id, name, role_label, skills_json, experience, passion, constraints,
              is_default, created_at, updated_at
       FROM founder_profiles WHERE id = ? AND user_id = ?`
    )
    .get(id, userId) as Record<string, unknown> | undefined;
  return row ? rowToNamedProfile(row) : null;
}

export function upsertFounderProfileInDb(
  userId: string,
  profile: Partial<StoredNamedFounderProfile> & { id: string }
): StoredNamedFounderProfile {
  const existing = getFounderProfileByIdFromDb(userId, profile.id);
  const existingAll = getFounderProfilesFromDb(userId);
  const now = new Date().toISOString();

  const shouldBeDefault =
    profile.isDefault === true ||
    (existingAll.length === 0) ||
    (existingAll.length === 1 && existing?.id === profile.id);

  if (shouldBeDefault) {
    db.prepare(`UPDATE founder_profiles SET is_default = 0 WHERE user_id = ?`).run(userId);
  }

  const clean: StoredNamedFounderProfile = {
    id: String(profile.id).slice(0, 128),
    name:
      typeof profile.name === 'string' && profile.name.trim()
        ? profile.name.trim().slice(0, 120)
        : existing?.name || 'Untitled Profile',
    roleLabel:
      typeof profile.roleLabel === 'string'
        ? profile.roleLabel.trim().slice(0, 120)
        : existing?.roleLabel || '',
    skills: Array.isArray(profile.skills)
      ? profile.skills.filter((s) => typeof s === 'string').map((s) => s.trim()).filter(Boolean).slice(0, 100)
      : existing?.skills || [],
    experience:
      typeof profile.experience === 'string'
        ? profile.experience.slice(0, 5000)
        : existing?.experience || '',
    passion:
      typeof profile.passion === 'string'
        ? profile.passion.slice(0, 5000)
        : existing?.passion || '',
    constraints:
      typeof profile.constraints === 'string'
        ? profile.constraints.slice(0, 5000)
        : existing?.constraints || '',
    isDefault: shouldBeDefault || Boolean(existing?.isDefault && profile.isDefault !== false),
    createdAt: existing?.createdAt || profile.createdAt || now,
    updatedAt: now,
  };

  db.prepare(
    `INSERT INTO founder_profiles (
       id, user_id, name, role_label, skills_json, experience, passion, constraints,
       is_default, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       role_label = excluded.role_label,
       skills_json = excluded.skills_json,
       experience = excluded.experience,
       passion = excluded.passion,
       constraints = excluded.constraints,
       is_default = excluded.is_default,
       updated_at = excluded.updated_at
     WHERE founder_profiles.user_id = excluded.user_id`
  ).run(
    clean.id,
    userId,
    clean.name,
    clean.roleLabel,
    JSON.stringify(clean.skills),
    clean.experience,
    clean.passion,
    clean.constraints,
    clean.isDefault ? 1 : 0,
    clean.createdAt,
    clean.updatedAt
  );

  return getFounderProfileByIdFromDb(userId, clean.id)!;
}

export function deleteFounderProfileInDb(userId: string, id: string): boolean {
  const target = getFounderProfileByIdFromDb(userId, id);
  if (!target) return false;

  const result = db
    .prepare(`DELETE FROM founder_profiles WHERE id = ? AND user_id = ?`)
    .run(id, userId);

  if (Number(result.changes || 0) > 0 && target.isDefault) {
    const remaining = getFounderProfilesFromDb(userId);
    if (remaining.length > 0) {
      db.prepare(`UPDATE founder_profiles SET is_default = 1 WHERE id = ? AND user_id = ?`).run(
        remaining[0].id,
        userId
      );
    }
  }
  return Number(result.changes || 0) > 0;
}

// Legacy helper returning default profile
export function getFounderProfileFromDb(userId: string): StoredFounderProfile {
  const all = getFounderProfilesFromDb(userId);
  const active = all.find((p) => p.isDefault) || all[0];
  if (!active) {
    return {
      skills: [],
      experience: '',
      passion: '',
      constraints: '',
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    skills: active.skills,
    experience: active.experience,
    passion: active.passion,
    constraints: active.constraints,
    updatedAt: active.updatedAt,
  };
}

// ==================== App Preferences Access ====================

export function getAppPreferencesFromDb(userId: string): StoredAppPreferences {
  const row = db
    .prepare(`SELECT value FROM app_state WHERE user_id = ? AND key = 'app_preferences'`)
    .get(userId) as { value: string | null } | undefined;

  const parsed = safeJsonParse<Partial<StoredAppPreferences>>(row?.value, {});
  return {
    language: parsed.language === 'id' ? 'id' : 'en',
    defaultAutoExpand:
      typeof parsed.defaultAutoExpand === 'boolean'
        ? parsed.defaultAutoExpand
        : DEFAULT_APP_PREFERENCES.defaultAutoExpand,
    defaultProfileMode:
      parsed.defaultProfileMode === 'combine_all' ? 'combine_all' : 'single',
    defaultMobileMapView:
      parsed.defaultMobileMapView === 'list' ? 'list' : 'canvas',
    strictConstraintsInAi:
      typeof parsed.strictConstraintsInAi === 'boolean'
        ? parsed.strictConstraintsInAi
        : DEFAULT_APP_PREFERENCES.strictConstraintsInAi,
    compactHistoryCards:
      typeof parsed.compactHistoryCards === 'boolean'
        ? parsed.compactHistoryCards
        : DEFAULT_APP_PREFERENCES.compactHistoryCards,
  };
}

export function saveAppPreferencesToDb(
  userId: string,
  prefs: Partial<StoredAppPreferences>
): StoredAppPreferences {
  const current = getAppPreferencesFromDb(userId);
  const next: StoredAppPreferences = {
    language:
      prefs.language === 'id' || prefs.language === 'en'
        ? prefs.language
        : current.language,
    defaultAutoExpand:
      typeof prefs.defaultAutoExpand === 'boolean'
        ? prefs.defaultAutoExpand
        : current.defaultAutoExpand,
    defaultProfileMode:
      prefs.defaultProfileMode === 'combine_all' || prefs.defaultProfileMode === 'single'
        ? prefs.defaultProfileMode
        : current.defaultProfileMode,
    defaultMobileMapView:
      prefs.defaultMobileMapView === 'list' || prefs.defaultMobileMapView === 'canvas'
        ? prefs.defaultMobileMapView
        : current.defaultMobileMapView,
    strictConstraintsInAi:
      typeof prefs.strictConstraintsInAi === 'boolean'
        ? prefs.strictConstraintsInAi
        : current.strictConstraintsInAi,
    compactHistoryCards:
      typeof prefs.compactHistoryCards === 'boolean'
        ? prefs.compactHistoryCards
        : current.compactHistoryCards,
  };

  db.prepare(
    `INSERT INTO app_state (user_id, key, value) VALUES (?, 'app_preferences', ?)
     ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value`
  ).run(userId, JSON.stringify(next));

  return next;
}

// ==================== Ideas Access ====================

function rowToIdea(row: Record<string, unknown>): StoredIdeaRecord {
  const pref = String(row.user_preference || 'unmarked');
  const validPref =
    pref === 'works' || pref === 'pivot' || pref === 'not_viable' ? pref : 'unmarked';

  return {
    id: String(row.id),
    title: String(row.title),
    summary: String(row.summary),
    targetMarket: String(row.target_market || ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    userPreference: validPref,
    userNotes: String(row.user_notes || ''),
    profileContext: row.profile_context_json
      ? safeJsonParse<unknown | null>(row.profile_context_json, null)
      : null,
    requiredSkills: safeJsonParse<unknown[]>(row.required_skills_json, []),
    mindMap: safeJsonParse<{ nodes: unknown[]; edges: unknown[] }>(row.mind_map_json, {
      nodes: [],
      edges: [],
    }),
    qaSession: safeJsonParse<{ questions: unknown[] }>(row.qa_session_json, {
      questions: [],
    }),
    validationReport: row.validation_report_json
      ? safeJsonParse<unknown | null>(row.validation_report_json, null)
      : null,
    leanCanvas: row.lean_canvas_json
      ? safeJsonParse<unknown | null>(row.lean_canvas_json, null)
      : null,
    chatHistory: safeJsonParse<unknown[]>(row.chat_history_json, []),
  };
}

export function getAllIdeasFromDb(userId: string): StoredIdeaRecord[] {
  const rows = db
    .prepare(
      `SELECT id, title, summary, target_market, user_preference, user_notes,
              profile_context_json, required_skills_json, mind_map_json, qa_session_json,
              validation_report_json, lean_canvas_json, chat_history_json, created_at, updated_at
       FROM ideas
       WHERE user_id = ?
       ORDER BY updated_at DESC`
    )
    .all(userId) as Record<string, unknown>[];

  return rows.map(rowToIdea);
}

export function getIdeaByIdFromDb(userId: string, id: string): StoredIdeaRecord | null {
  const row = db
    .prepare(
      `SELECT id, title, summary, target_market, user_preference, user_notes,
              profile_context_json, required_skills_json, mind_map_json, qa_session_json,
              validation_report_json, lean_canvas_json, chat_history_json, created_at, updated_at
       FROM ideas WHERE id = ? AND user_id = ?`
    )
    .get(id, userId) as Record<string, unknown> | undefined;

  return row ? rowToIdea(row) : null;
}

export function upsertIdeaToDb(userId: string, idea: StoredIdeaRecord): StoredIdeaRecord {
  const validPref =
    idea.userPreference === 'works' ||
    idea.userPreference === 'pivot' ||
    idea.userPreference === 'not_viable'
      ? idea.userPreference
      : 'unmarked';

  const now = new Date().toISOString();
  const createdAt = idea.createdAt || now;
  const updatedAt = idea.updatedAt || now;

  db.prepare(
    `INSERT INTO ideas (
       id, user_id, title, summary, target_market, user_preference, user_notes,
       profile_context_json, required_skills_json, mind_map_json, qa_session_json,
       validation_report_json, lean_canvas_json, chat_history_json, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       summary = excluded.summary,
       target_market = excluded.target_market,
       user_preference = excluded.user_preference,
       user_notes = excluded.user_notes,
       profile_context_json = excluded.profile_context_json,
       required_skills_json = excluded.required_skills_json,
       mind_map_json = excluded.mind_map_json,
       qa_session_json = excluded.qa_session_json,
       validation_report_json = excluded.validation_report_json,
       lean_canvas_json = excluded.lean_canvas_json,
       chat_history_json = excluded.chat_history_json,
       updated_at = excluded.updated_at
     WHERE ideas.user_id = excluded.user_id`
  ).run(
    String(idea.id).slice(0, 128),
    userId,
    String(idea.title).slice(0, 300),
    String(idea.summary).slice(0, 5000),
    String(idea.targetMarket || '').slice(0, 1000),
    validPref,
    String(idea.userNotes || '').slice(0, 5000),
    idea.profileContext ? JSON.stringify(idea.profileContext) : null,
    JSON.stringify(Array.isArray(idea.requiredSkills) ? idea.requiredSkills : []),
    JSON.stringify(idea.mindMap || { nodes: [], edges: [] }),
    JSON.stringify(idea.qaSession || { questions: [] }),
    idea.validationReport ? JSON.stringify(idea.validationReport) : null,
    idea.leanCanvas ? JSON.stringify(idea.leanCanvas) : null,
    JSON.stringify(Array.isArray(idea.chatHistory) ? idea.chatHistory.slice(-60) : []),
    createdAt,
    updatedAt
  );

  return getIdeaByIdFromDb(userId, idea.id)!;
}

export function deleteIdeaFromDb(userId: string, id: string): boolean {
  const result = db
    .prepare(`DELETE FROM ideas WHERE id = ? AND user_id = ?`)
    .run(id, userId);
  return Number(result.changes || 0) > 0;
}

export function getActiveIdeaIdFromDb(userId: string): string | null {
  const row = db
    .prepare(`SELECT value FROM app_state WHERE user_id = ? AND key = 'active_idea_id'`)
    .get(userId) as { value: string | null } | undefined;
  return row?.value ?? null;
}

export function setActiveIdeaIdInDb(userId: string, id: string | null): void {
  if (id === null) {
    db.prepare(`DELETE FROM app_state WHERE user_id = ? AND key = 'active_idea_id'`).run(userId);
    return;
  }
  db.prepare(
    `INSERT INTO app_state (user_id, key, value) VALUES (?, 'active_idea_id', ?)
     ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value`
  ).run(userId, String(id).slice(0, 128));
}

// ==================== Workspace Database Sync (Export / Merge / Restore) ====================

export interface WorkspaceSyncBundle {
  format: 'branchout-sync-v1';
  schemaVersion: number;
  exportedAt: string;
  user: {
    email: string;
    name: string;
  };
  founderProfiles: StoredNamedFounderProfile[];
  appPreferences: StoredAppPreferences;
  ideas: StoredIdeaRecord[];
  activeIdeaId: string | null;
}

export function exportUserWorkspaceBundle(
  userId: string,
  user: Pick<StoredUser, 'email' | 'name'>
): WorkspaceSyncBundle {
  syncDatabase();
  const founderProfiles = getFounderProfilesFromDb(userId);
  const appPreferences = getAppPreferencesFromDb(userId);
  const ideas = getAllIdeasFromDb(userId);
  const activeIdeaId = getActiveIdeaIdFromDb(userId);

  return {
    format: 'branchout-sync-v1',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    user: {
      email: user.email,
      name: user.name,
    },
    founderProfiles,
    appPreferences,
    ideas,
    activeIdeaId,
  };
}

function parseTimestampMs(iso: unknown): number {
  if (typeof iso !== 'string' || !iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

export function importUserWorkspaceBundle(
  userId: string,
  rawBundle: unknown,
  mode: 'merge' | 'replace' = 'merge'
): {
  mode: 'merge' | 'replace';
  syncedAt: string;
  profilesAdded: number;
  profilesUpdated: number;
  ideasAdded: number;
  ideasUpdated: number;
  founderProfiles: StoredNamedFounderProfile[];
  founderProfile: StoredFounderProfile;
  appPreferences: StoredAppPreferences;
  ideas: StoredIdeaRecord[];
  activeIdeaId: string | null;
} {
  if (!rawBundle || typeof rawBundle !== 'object') {
    throw new Error('Invalid sync bundle format.');
  }
  const bundle = rawBundle as Partial<WorkspaceSyncBundle>;
  if (bundle.format && bundle.format !== 'branchout-sync-v1') {
    throw new Error('Unsupported sync file format.');
  }

  const incomingProfiles = Array.isArray(bundle.founderProfiles) ? bundle.founderProfiles : [];
  const incomingIdeas = Array.isArray(bundle.ideas) ? bundle.ideas : [];

  let profilesAdded = 0;
  let profilesUpdated = 0;
  let ideasAdded = 0;
  let ideasUpdated = 0;

  db.exec('BEGIN IMMEDIATE;');
  try {
    if (mode === 'replace') {
      db.prepare(`DELETE FROM founder_profiles WHERE user_id = ?`).run(userId);
      db.prepare(`DELETE FROM ideas WHERE user_id = ?`).run(userId);
      db.prepare(`DELETE FROM app_state WHERE user_id = ? AND key = 'active_idea_id'`).run(userId);
    }

    const existingProfiles = getFounderProfilesFromDb(userId);
    const profileMap = new Map(existingProfiles.map((p) => [p.id, p]));

    const upsertProfileRaw = db.prepare(
      `INSERT INTO founder_profiles (
         id, user_id, name, role_label, skills_json, experience, passion, constraints,
         is_default, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         role_label = excluded.role_label,
         skills_json = excluded.skills_json,
         experience = excluded.experience,
         passion = excluded.passion,
         constraints = excluded.constraints,
         is_default = excluded.is_default,
         updated_at = excluded.updated_at
       WHERE founder_profiles.user_id = excluded.user_id`
    );

    const now = new Date().toISOString();
    for (const rawProf of incomingProfiles) {
      if (!rawProf || typeof rawProf !== 'object' || typeof rawProf.id !== 'string' || !rawProf.id.trim()) {
        continue;
      }
      const cleanId = rawProf.id.trim().slice(0, 128);
      const existing = profileMap.get(cleanId);
      const incomingUpdatedAt =
        typeof rawProf.updatedAt === 'string' && rawProf.updatedAt ? rawProf.updatedAt : now;

      if (existing) {
        if (mode === 'merge' && parseTimestampMs(incomingUpdatedAt) <= parseTimestampMs(existing.updatedAt)) {
          continue;
        }
        profilesUpdated += 1;
      } else {
        profilesAdded += 1;
      }

      const cleanSkills = Array.isArray(rawProf.skills)
        ? rawProf.skills.filter((s) => typeof s === 'string').map((s) => s.trim()).filter(Boolean).slice(0, 100)
        : [];
      const createdAt =
        typeof rawProf.createdAt === 'string' && rawProf.createdAt ? rawProf.createdAt : incomingUpdatedAt;

      upsertProfileRaw.run(
        cleanId,
        userId,
        typeof rawProf.name === 'string' && rawProf.name.trim()
          ? rawProf.name.trim().slice(0, 120)
          : 'Founder Profile',
        typeof rawProf.roleLabel === 'string' ? rawProf.roleLabel.trim().slice(0, 120) : '',
        JSON.stringify(cleanSkills),
        typeof rawProf.experience === 'string' ? rawProf.experience.slice(0, 5000) : '',
        typeof rawProf.passion === 'string' ? rawProf.passion.slice(0, 5000) : '',
        typeof rawProf.constraints === 'string' ? rawProf.constraints.slice(0, 5000) : '',
        rawProf.isDefault ? 1 : 0,
        createdAt,
        incomingUpdatedAt
      );
    }

    // Ensure exactly one default profile when multiple exist
    const afterProfiles = getFounderProfilesFromDb(userId);
    const defaultProfiles = afterProfiles.filter((p) => p.isDefault);
    if (afterProfiles.length > 0 && defaultProfiles.length === 0) {
      db.prepare(`UPDATE founder_profiles SET is_default = 1 WHERE id = ? AND user_id = ?`).run(
        afterProfiles[0].id,
        userId
      );
    } else if (defaultProfiles.length > 1) {
      const keepId = defaultProfiles[0].id;
      db.prepare(`UPDATE founder_profiles SET is_default = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE user_id = ?`).run(
        keepId,
        userId
      );
    }

    const existingIdeas = getAllIdeasFromDb(userId);
    const ideaMap = new Map(existingIdeas.map((i) => [i.id, i]));

    for (const rawIdea of incomingIdeas) {
      if (
        !rawIdea ||
        typeof rawIdea !== 'object' ||
        typeof rawIdea.id !== 'string' ||
        !rawIdea.id.trim() ||
        typeof rawIdea.title !== 'string' ||
        !rawIdea.title.trim()
      ) {
        continue;
      }
      const cleanId = rawIdea.id.trim().slice(0, 128);
      const existing = ideaMap.get(cleanId);
      const incomingUpdatedAt =
        typeof rawIdea.updatedAt === 'string' && rawIdea.updatedAt ? rawIdea.updatedAt : now;

      if (existing) {
        if (mode === 'merge' && parseTimestampMs(incomingUpdatedAt) <= parseTimestampMs(existing.updatedAt)) {
          continue;
        }
        ideasUpdated += 1;
      } else {
        ideasAdded += 1;
      }

      upsertIdeaToDb(userId, {
        id: cleanId,
        title: rawIdea.title,
        summary: typeof rawIdea.summary === 'string' ? rawIdea.summary : '',
        targetMarket: typeof rawIdea.targetMarket === 'string' ? rawIdea.targetMarket : '',
        createdAt:
          typeof rawIdea.createdAt === 'string' && rawIdea.createdAt ? rawIdea.createdAt : incomingUpdatedAt,
        updatedAt: incomingUpdatedAt,
        userPreference:
          rawIdea.userPreference === 'works' ||
          rawIdea.userPreference === 'pivot' ||
          rawIdea.userPreference === 'not_viable'
            ? rawIdea.userPreference
            : 'unmarked',
        userNotes: typeof rawIdea.userNotes === 'string' ? rawIdea.userNotes : '',
        profileContext: rawIdea.profileContext ?? null,
        requiredSkills: Array.isArray(rawIdea.requiredSkills) ? rawIdea.requiredSkills : [],
        mindMap:
          rawIdea.mindMap && typeof rawIdea.mindMap === 'object'
            ? {
                nodes: Array.isArray(rawIdea.mindMap.nodes) ? rawIdea.mindMap.nodes : [],
                edges: Array.isArray(rawIdea.mindMap.edges) ? rawIdea.mindMap.edges : [],
              }
            : { nodes: [], edges: [] },
        qaSession:
          rawIdea.qaSession && typeof rawIdea.qaSession === 'object'
            ? {
                questions: Array.isArray(rawIdea.qaSession.questions)
                  ? rawIdea.qaSession.questions
                  : [],
              }
            : { questions: [] },
        validationReport: rawIdea.validationReport ?? null,
        leanCanvas: rawIdea.leanCanvas ?? null,
        chatHistory: Array.isArray(rawIdea.chatHistory) ? rawIdea.chatHistory : [],
      });
    }

    if (bundle.appPreferences && typeof bundle.appPreferences === 'object') {
      saveAppPreferencesToDb(userId, bundle.appPreferences);
    }

    if (typeof bundle.activeIdeaId === 'string' && bundle.activeIdeaId) {
      const hasIdea = getIdeaByIdFromDb(userId, bundle.activeIdeaId);
      if (hasIdea) {
        setActiveIdeaIdInDb(userId, bundle.activeIdeaId);
      }
    }

    db.exec('COMMIT;');
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // ignore rollback errors
    }
    throw err;
  }

  const { syncedAt } = syncDatabase();
  const founderProfiles = getFounderProfilesFromDb(userId);
  const founderProfile = getFounderProfileFromDb(userId);
  const appPreferences = getAppPreferencesFromDb(userId);
  const ideas = getAllIdeasFromDb(userId);
  let activeIdeaId = getActiveIdeaIdFromDb(userId);
  if (activeIdeaId && !ideas.some((i) => i.id === activeIdeaId)) {
    activeIdeaId = ideas[0]?.id ?? null;
    setActiveIdeaIdInDb(userId, activeIdeaId);
  }

  return {
    mode,
    syncedAt,
    profilesAdded,
    profilesUpdated,
    ideasAdded,
    ideasUpdated,
    founderProfiles,
    founderProfile,
    appPreferences,
    ideas,
    activeIdeaId,
  };
}
