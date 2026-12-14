import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';

export type UserRole = 'admin' | 'user';

export interface StoredUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  createdAt: string;
}

export interface StoredAdminUserSummary extends StoredUser {
  profileCount: number;
  ideaCount: number;
}

export type AiProviderMode = 'gemini' | '9router';

export interface StoredAiSystemConfig {
  provider: AiProviderMode;
  geminiApiKey: string;
  geminiModel: string;
  nineRouterBaseUrl: string;
  nineRouterApiKey: string;
  nineRouterModel: string;
  updatedAt: string;
}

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

export const SCHEMA_VERSION = 5;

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
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS system_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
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

function deriveCleanUsername(rawSource: string, taken: Set<string>): string {
  const localPart = rawSource.includes('@') ? rawSource.split('@')[0] : rawSource;
  let base = localPart
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, 32);
  if (base.length < 2) {
    base = 'user';
  }
  let candidate = base;
  let suffix = 2;
  while (taken.has(candidate)) {
    candidate = `${base.slice(0, 28)}_${suffix}`;
    suffix += 1;
  }
  taken.add(candidate);
  return candidate;
}

// Migrate or initialize user-scoped tables cleanly
function initUserScopedTables() {
  if (!tableHasColumn('users', 'role')) {
    db.exec(`ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';`);
  }

  if (!tableHasColumn('users', 'username')) {
    const existingRows = db
      .prepare(`SELECT id, email, name, password_hash, role, created_at FROM users ORDER BY created_at ASC`)
      .all() as {
      id: string;
      email: string;
      name: string;
      password_hash: string;
      role: string;
      created_at: string;
    }[];

    const taken = new Set<string>();
    const migrated = existingRows.map((row) => ({
      ...row,
      username: deriveCleanUsername(row.email || row.name || row.id, taken),
    }));

    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(`
        CREATE TABLE users_v5 (
          id TEXT PRIMARY KEY,
          username TEXT NOT NULL UNIQUE,
          email TEXT NOT NULL DEFAULT '',
          name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'user',
          created_at TEXT NOT NULL
        );
      `);
      const insertStmt = db.prepare(
        `INSERT INTO users_v5 (id, username, email, name, password_hash, role, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const row of migrated) {
        insertStmt.run(
          row.id,
          row.username,
          row.email || '',
          row.name,
          row.password_hash,
          row.role || 'user',
          row.created_at
        );
      }
      db.exec(`DROP TABLE users;`);
      db.exec(`ALTER TABLE users_v5 RENAME TO users;`);
      db.exec('COMMIT;');
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // ignore rollback error
      }
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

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

export function countAdminsInDb(): number {
  const row = db
    .prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'`)
    .get() as { cnt: number };
  return Number(row?.cnt || 0);
}

function normalizeUserRole(raw: unknown): UserRole {
  return raw === 'admin' ? 'admin' : 'user';
}

export function isValidUsername(raw: string): boolean {
  return /^[a-z0-9._-]{2,40}$/.test(raw.trim().toLowerCase());
}

export function createUserInDb(params: {
  username: string;
  name: string;
  password: string;
  role?: UserRole;
}): StoredUser {
  const normalizedUsername = params.username.trim().toLowerCase();
  const cleanName = params.name.trim().slice(0, 100);
  const role: UserRole = normalizeUserRole(params.role);
  const id = `usr_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();
  const passwordHash = hashPassword(params.password);

  const isFirstUser = countUsersInDb() === 0;

  db.prepare(
    `INSERT INTO users (id, username, email, name, password_hash, role, created_at)
     VALUES (?, ?, '', ?, ?, ?, ?)`
  ).run(id, normalizedUsername, cleanName, passwordHash, role, now);

  // Claim any pre-auth legacy rows for the very first registered user
  if (isFirstUser) {
    db.prepare(`UPDATE founder_profile SET user_id = ? WHERE user_id = ''`).run(id);
    db.prepare(`UPDATE ideas SET user_id = ? WHERE user_id = ''`).run(id);
  }

  return { id, username: normalizedUsername, name: cleanName, role, createdAt: now };
}

export function bootstrapFirstAdminInDb(params: {
  username: string;
  name: string;
  password: string;
}): StoredUser {
  const normalizedUsername = params.username.trim().toLowerCase();
  const cleanName = params.name.trim().slice(0, 100);
  const id = `usr_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();
  const passwordHash = hashPassword(params.password);

  db.exec('BEGIN IMMEDIATE;');
  try {
    const adminCntRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'`)
      .get() as { cnt: number };
    if (Number(adminCntRow?.cnt || 0) > 0) {
      throw new Error('ADMIN_ALREADY_EXISTS');
    }

    const existingUsername = db
      .prepare(`SELECT id FROM users WHERE username = ?`)
      .get(normalizedUsername) as { id: string } | undefined;
    if (existingUsername) {
      throw new Error('USERNAME_ALREADY_EXISTS');
    }

    const totalUsersRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM users`)
      .get() as { cnt: number };
    const isFirstUser = Number(totalUsersRow?.cnt || 0) === 0;

    db.prepare(
      `INSERT INTO users (id, username, email, name, password_hash, role, created_at)
       VALUES (?, ?, '', ?, ?, 'admin', ?)`
    ).run(id, normalizedUsername, cleanName, passwordHash, now);

    if (isFirstUser) {
      db.prepare(`UPDATE founder_profile SET user_id = ? WHERE user_id = ''`).run(id);
      db.prepare(`UPDATE ideas SET user_id = ? WHERE user_id = ''`).run(id);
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

  return { id, username: normalizedUsername, name: cleanName, role: 'admin', createdAt: now };
}

export function ensureEnvLocalAdmin(): void {
  const rawEnvUsername =
    (process.env.LOCAL_ADMIN_USERNAME || '').trim() ||
    (process.env.LOCAL_ADMIN_EMAIL || '').trim().split('@')[0] ||
    '';
  const envUsername = rawEnvUsername
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '_')
    .slice(0, 40);
  const envPassword = process.env.LOCAL_ADMIN_PASSWORD || '';
  const envName = (process.env.LOCAL_ADMIN_NAME || 'Local Admin').trim().slice(0, 100) || 'Local Admin';
  if (!envUsername || !isValidUsername(envUsername) || envPassword.length < 6) return;

  const existing = db
    .prepare(`SELECT id, role FROM users WHERE username = ?`)
    .get(envUsername) as { id: string; role: string } | undefined;

  const passwordHash = hashPassword(envPassword);
  if (existing) {
    db.prepare(`UPDATE users SET role = 'admin', password_hash = ?, name = ? WHERE id = ?`).run(
      passwordHash,
      envName,
      existing.id
    );
  } else {
    const id = `usr_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();
    const isFirstUser = countUsersInDb() === 0;
    db.prepare(
      `INSERT INTO users (id, username, email, name, password_hash, role, created_at)
       VALUES (?, ?, '', ?, ?, 'admin', ?)`
    ).run(id, envUsername, envName, passwordHash, now);
    if (isFirstUser) {
      db.prepare(`UPDATE founder_profile SET user_id = ? WHERE user_id = ''`).run(id);
      db.prepare(`UPDATE ideas SET user_id = ? WHERE user_id = ''`).run(id);
    }
  }
}

ensureEnvLocalAdmin();

export function authenticateUserInDb(username: string, password: string): StoredUser | null {
  const normalizedUsername = username.trim().toLowerCase();
  const row = db
    .prepare(
      `SELECT id, username, name, password_hash, role, created_at FROM users WHERE username = ?`
    )
    .get(normalizedUsername) as
    | { id: string; username: string; name: string; password_hash: string; role: string; created_at: string }
    | undefined;

  if (!row) return null;
  if (!verifyPassword(password, row.password_hash)) return null;

  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role: normalizeUserRole(row.role),
    createdAt: row.created_at,
  };
}

export function getUserByUsernameInDb(username: string): StoredUser | null {
  const normalizedUsername = username.trim().toLowerCase();
  const row = db
    .prepare(`SELECT id, username, name, role, created_at FROM users WHERE username = ?`)
    .get(normalizedUsername) as
    | { id: string; username: string; name: string; role: string; created_at: string }
    | undefined;

  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role: normalizeUserRole(row.role),
    createdAt: row.created_at,
  };
}

export function listAllUsersForAdmin(): StoredAdminUserSummary[] {
  const rows = db
    .prepare(
      `SELECT u.id, u.username, u.name, u.role, u.created_at,
              (SELECT COUNT(*) FROM founder_profiles fp WHERE fp.user_id = u.id) AS profile_count,
              (SELECT COUNT(*) FROM ideas i WHERE i.user_id = u.id) AS idea_count
       FROM users u
       ORDER BY CASE WHEN u.role = 'admin' THEN 0 ELSE 1 END, u.created_at ASC`
    )
    .all() as {
    id: string;
    username: string;
    name: string;
    role: string;
    created_at: string;
    profile_count: number;
    idea_count: number;
  }[];

  return rows.map((row) => ({
    id: row.id,
    username: row.username,
    name: row.name,
    role: normalizeUserRole(row.role),
    createdAt: row.created_at,
    profileCount: Number(row.profile_count || 0),
    ideaCount: Number(row.idea_count || 0),
  }));
}

export function updateUserByAdmin(params: {
  userId: string;
  actorUserId: string;
  name?: string;
  role?: UserRole;
  password?: string;
}): StoredUser {
  const target = db
    .prepare(`SELECT id, username, name, role, created_at FROM users WHERE id = ?`)
    .get(params.userId) as
    | { id: string; username: string; name: string; role: string; created_at: string }
    | undefined;

  if (!target) {
    throw new Error('USER_NOT_FOUND');
  }

  const currentRole = normalizeUserRole(target.role);
  const nextRole = params.role ? normalizeUserRole(params.role) : currentRole;
  const nextName =
    typeof params.name === 'string' && params.name.trim().length >= 2
      ? params.name.trim().slice(0, 100)
      : target.name;

  if (currentRole === 'admin' && nextRole !== 'admin') {
    if (params.userId === params.actorUserId) {
      throw new Error('CANNOT_DEMOTE_SELF');
    }
    if (countAdminsInDb() <= 1) {
      throw new Error('CANNOT_DEMOTE_LAST_ADMIN');
    }
  }

  db.prepare(`UPDATE users SET name = ?, role = ? WHERE id = ?`).run(
    nextName,
    nextRole,
    params.userId
  );

  if (typeof params.password === 'string' && params.password.length > 0) {
    const passwordHash = hashPassword(params.password);
    db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(
      passwordHash,
      params.userId
    );
    if (params.userId !== params.actorUserId) {
      db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(params.userId);
    }
  }

  return {
    id: target.id,
    username: target.username,
    name: nextName,
    role: nextRole,
    createdAt: target.created_at,
  };
}

export function deleteUserByAdmin(params: {
  userId: string;
  actorUserId: string;
}): void {
  if (params.userId === params.actorUserId) {
    throw new Error('CANNOT_DELETE_SELF');
  }
  const target = db
    .prepare(`SELECT id, role FROM users WHERE id = ?`)
    .get(params.userId) as { id: string; role: string } | undefined;

  if (!target) {
    throw new Error('USER_NOT_FOUND');
  }
  if (normalizeUserRole(target.role) === 'admin' && countAdminsInDb() <= 1) {
    throw new Error('CANNOT_DELETE_LAST_ADMIN');
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.prepare(`DELETE FROM ideas WHERE user_id = ?`).run(params.userId);
    db.prepare(`DELETE FROM app_state WHERE user_id = ?`).run(params.userId);
    db.prepare(`DELETE FROM users WHERE id = ?`).run(params.userId);
    db.exec('COMMIT;');
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // ignore rollback error
    }
    throw err;
  }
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
      `SELECT u.id, u.username, u.name, u.role, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | { id: string; username: string; name: string; role: string; created_at: string; expires_at: string }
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
    username: row.username,
    name: row.name,
    role: normalizeUserRole(row.role),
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
    username: string;
    name: string;
  };
  founderProfiles: StoredNamedFounderProfile[];
  appPreferences: StoredAppPreferences;
  ideas: StoredIdeaRecord[];
  activeIdeaId: string | null;
}

export function exportUserWorkspaceBundle(
  userId: string,
  user: Pick<StoredUser, 'username' | 'name'>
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
      username: user.username,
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

// ==================== Global AI Provider & 9Router System Configuration ====================

const AI_CONFIG_SETTING_KEY = 'ai_system_config';

function maskSecret(secret: string): string {
  const trimmed = secret.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function getDefaultAiSystemConfig(): StoredAiSystemConfig {
  return {
    provider: 'gemini',
    geminiApiKey: '',
    geminiModel: 'gemini-4-hydrogen',
    nineRouterBaseUrl: (process.env.NINE_ROUTER_BASE_URL || 'http://localhost:20128/v1').trim(),
    nineRouterApiKey: '',
    nineRouterModel: (process.env.NINE_ROUTER_MODEL || '').trim(),
    updatedAt: '',
  };
}

export function getAiSystemConfigFromDb(): StoredAiSystemConfig {
  const defaults = getDefaultAiSystemConfig();
  const row = db
    .prepare(`SELECT value, updated_at FROM system_settings WHERE key = ?`)
    .get(AI_CONFIG_SETTING_KEY) as { value: string; updated_at: string } | undefined;

  if (!row) return defaults;
  const parsed = safeJsonParse<Partial<StoredAiSystemConfig>>(row.value, {});
  return {
    provider: parsed.provider === '9router' ? '9router' : 'gemini',
    geminiApiKey: typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey.trim() : '',
    geminiModel:
      typeof parsed.geminiModel === 'string' && parsed.geminiModel.trim()
        ? parsed.geminiModel.trim()
        : defaults.geminiModel,
    nineRouterBaseUrl:
      typeof parsed.nineRouterBaseUrl === 'string' && parsed.nineRouterBaseUrl.trim()
        ? parsed.nineRouterBaseUrl.trim()
        : defaults.nineRouterBaseUrl,
    nineRouterApiKey:
      typeof parsed.nineRouterApiKey === 'string' ? parsed.nineRouterApiKey.trim() : '',
    nineRouterModel:
      typeof parsed.nineRouterModel === 'string' ? parsed.nineRouterModel.trim() : defaults.nineRouterModel,
    updatedAt: row.updated_at || parsed.updatedAt || '',
  };
}

export function getMaskedAiSystemConfig(): MaskedAiSystemConfig {
  const cfg = getAiSystemConfigFromDb();
  const envGemini = (process.env.GEMINI_API_KEY || '').trim();
  const hasEnvGeminiApiKey = Boolean(envGemini && envGemini !== 'MY_GEMINI_API_KEY');
  const envNineRouter = (process.env.NINE_ROUTER_API_KEY || '').trim();
  const hasEnvNineRouterApiKey = Boolean(envNineRouter);

  const effectiveGemini = cfg.geminiApiKey || (hasEnvGeminiApiKey ? envGemini : '');
  const effectiveNineRouter = cfg.nineRouterApiKey || envNineRouter;

  return {
    provider: cfg.provider,
    geminiModel: cfg.geminiModel,
    hasDbGeminiApiKey: Boolean(cfg.geminiApiKey),
    hasEnvGeminiApiKey,
    geminiApiKeyPreview: maskSecret(effectiveGemini),
    nineRouterBaseUrl: cfg.nineRouterBaseUrl,
    nineRouterModel: cfg.nineRouterModel,
    hasDbNineRouterApiKey: Boolean(cfg.nineRouterApiKey),
    hasEnvNineRouterApiKey,
    nineRouterApiKeyPreview: maskSecret(effectiveNineRouter),
    updatedAt: cfg.updatedAt,
  };
}

export function getPublicAiStatus(): {
  provider: AiProviderMode;
  model: string;
  configured: boolean;
} {
  const cfg = getAiSystemConfigFromDb();
  if (cfg.provider === '9router') {
    return {
      provider: '9router',
      model: cfg.nineRouterModel || '9Router Default',
      configured: Boolean(cfg.nineRouterBaseUrl && cfg.nineRouterModel),
    };
  }
  const envGemini = (process.env.GEMINI_API_KEY || '').trim();
  const effectiveKey = cfg.geminiApiKey || (envGemini !== 'MY_GEMINI_API_KEY' ? envGemini : '');
  return {
    provider: 'gemini',
    model: cfg.geminiModel || 'gemini-4-hydrogen',
    configured: Boolean(effectiveKey),
  };
}

export function saveAiSystemConfigToDb(patch: {
  provider?: AiProviderMode;
  geminiApiKey?: string;
  clearGeminiApiKey?: boolean;
  geminiModel?: string;
  nineRouterBaseUrl?: string;
  nineRouterApiKey?: string;
  clearNineRouterApiKey?: boolean;
  nineRouterModel?: string;
}): MaskedAiSystemConfig {
  const current = getAiSystemConfigFromDb();
  const now = new Date().toISOString();

  let nextGeminiKey = current.geminiApiKey;
  if (patch.clearGeminiApiKey) {
    nextGeminiKey = '';
  } else if (typeof patch.geminiApiKey === 'string' && patch.geminiApiKey.trim()) {
    nextGeminiKey = patch.geminiApiKey.trim().slice(0, 500);
  }

  let nextNineRouterKey = current.nineRouterApiKey;
  if (patch.clearNineRouterApiKey) {
    nextNineRouterKey = '';
  } else if (typeof patch.nineRouterApiKey === 'string' && patch.nineRouterApiKey.trim()) {
    nextNineRouterKey = patch.nineRouterApiKey.trim().slice(0, 500);
  }

  const nextConfig: StoredAiSystemConfig = {
    provider: patch.provider === '9router' ? '9router' : patch.provider === 'gemini' ? 'gemini' : current.provider,
    geminiApiKey: nextGeminiKey,
    geminiModel:
      typeof patch.geminiModel === 'string' && patch.geminiModel.trim()
        ? patch.geminiModel.trim().slice(0, 120)
        : current.geminiModel,
    nineRouterBaseUrl:
      typeof patch.nineRouterBaseUrl === 'string' && patch.nineRouterBaseUrl.trim()
        ? patch.nineRouterBaseUrl.trim().slice(0, 300)
        : current.nineRouterBaseUrl,
    nineRouterApiKey: nextNineRouterKey,
    nineRouterModel:
      typeof patch.nineRouterModel === 'string'
        ? patch.nineRouterModel.trim().slice(0, 160)
        : current.nineRouterModel,
    updatedAt: now,
  };

  db.prepare(
    `INSERT INTO system_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`
  ).run(AI_CONFIG_SETTING_KEY, JSON.stringify(nextConfig), now);

  syncDatabase();
  return getMaskedAiSystemConfig();
}

