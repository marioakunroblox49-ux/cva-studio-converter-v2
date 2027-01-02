import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { CvaDiscordProfile, UploadHistoryItem } from "@/types/audio";

export interface StoredUserRecord extends CvaDiscordProfile {
  passwordHash?: string;
}

export interface ActiveSessionRecord {
  lastSeen: number;
  ip: string;
  location: string;
  username?: string;
}

export interface VisitLogRecord {
  timestamp: string;
  ip: string;
  location: string;
  username?: string;
}

export interface StatsSchema {
  totalVisits: number;
  activeSessions: Record<string, ActiveSessionRecord>;
  visitLogs: VisitLogRecord[];
}

export interface DatabaseSchema {
  users: Record<string, StoredUserRecord>;
  history: Record<string, UploadHistoryItem[]>;
  stats: StatsSchema;
}

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");
const ACTIVE_WINDOW_MS = 120_000; // 2 minutes

function ensureDb(): DatabaseSchema {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const initial: DatabaseSchema = {
      users: {},
      history: {},
      stats: { totalVisits: 0, activeSessions: {}, visitLogs: [] },
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }

  try {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: parsed.users ?? {},
      history: parsed.history ?? {},
      stats: {
        totalVisits: parsed.stats?.totalVisits ?? 0,
        activeSessions: parsed.stats?.activeSessions ?? {},
        visitLogs: parsed.stats?.visitLogs ?? [],
      },
    };
  } catch {
    return {
      users: {},
      history: {},
      stats: { totalVisits: 0, activeSessions: {}, visitLogs: [] },
    };
  }
}

function writeDb(db: DatabaseSchema): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpPath, DB_PATH);
}

export function normalizeUsernameKey(username: string): string {
  return username.trim().toLowerCase().replace(/^@+/, "").replace(/\s+/g, "");
}

export function normalizeUserId(username: string): string {
  const slug = normalizeUsernameKey(username).replace(/[^a-z0-9_.-]/g, "_");
  return slug ? `cva_${slug}` : `cva_user_${Date.now()}`;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function toPublicProfile(record: StoredUserRecord): CvaDiscordProfile {
  return {
    userId: record.userId,
    displayName: record.displayName,
    username: record.username,
    avatarUrl: record.avatarUrl,
    joinedAt: record.joinedAt,
    mode: "manual",
  };
}

export function registerAccount(params: {
  displayName: string;
  username: string;
  password: string;
}): { ok: true; user: CvaDiscordProfile } | { ok: false; error: string } {
  const db = ensureDb();
  const normalizedUser = normalizeUsernameKey(params.username);
  const normalizedDisplay = params.displayName.trim().toLowerCase();
  const userId = normalizeUserId(params.username);

  const allUsers = Object.values(db.users);
  if (
    allUsers.some(
      (u) => normalizeUsernameKey(u.username) === normalizedUser
    ) ||
    db.users[userId]?.passwordHash
  ) {
    return {
      ok: false,
      error: "Username sudah terpakai. Silakan gunakan username lain.",
    };
  }

  if (
    allUsers.some(
      (u) => u.displayName.trim().toLowerCase() === normalizedDisplay
    )
  ) {
    return {
      ok: false,
      error: "Nama sudah terpakai. Silakan gunakan nama lain.",
    };
  }

  const record: StoredUserRecord = {
    userId,
    displayName: params.displayName.trim(),
    username: `@${normalizedUser}`,
    avatarUrl: null,
    joinedAt: new Date().toISOString(),
    mode: "manual",
    passwordHash: hashPassword(params.password),
  };

  db.users[userId] = record;
  writeDb(db);
  return { ok: true, user: toPublicProfile(record) };
}

export function loginAccount(params: {
  username: string;
  password: string;
}): { ok: true; user: CvaDiscordProfile } | { ok: false; error: string } {
  const db = ensureDb();
  const userId = normalizeUserId(params.username);
  const record = db.users[userId];

  if (!record || !record.passwordHash) {
    return {
      ok: false,
      error: "Username tidak ditemukan. Silakan daftar akun baru.",
    };
  }

  if (!verifyPassword(params.password, record.passwordHash)) {
    return {
      ok: false,
      error: "Password salah. Periksa kembali password Anda.",
    };
  }

  return { ok: true, user: toPublicProfile(record) };
}

export function upsertUser(
  profile: CvaDiscordProfile
): { ok: true; user: CvaDiscordProfile } | { ok: false; error: string } {
  const db = ensureDb();
  const userId = profile.userId || normalizeUserId(profile.username);
  const normalizedUser = normalizeUsernameKey(profile.username);
  const normalizedDisplay = profile.displayName.trim().toLowerCase();

  for (const existing of Object.values(db.users)) {
    if (existing.userId === userId) continue;
    if (normalizeUsernameKey(existing.username) === normalizedUser) {
      return {
        ok: false,
        error: "Username sudah terpakai. Silakan gunakan username lain.",
      };
    }
    if (existing.displayName.trim().toLowerCase() === normalizedDisplay) {
      return {
        ok: false,
        error: "Nama sudah terpakai. Silakan gunakan nama lain.",
      };
    }
  }

  const existing = db.users[userId];
  const saved: StoredUserRecord = {
    ...existing,
    ...profile,
    userId,
    displayName: profile.displayName.trim(),
    username: `@${normalizedUser}`,
    joinedAt:
      existing?.joinedAt || profile.joinedAt || new Date().toISOString(),
  };
  db.users[userId] = saved;
  writeDb(db);
  return { ok: true, user: toPublicProfile(saved) };
}

export function getUserById(userId: string): CvaDiscordProfile | null {
  const db = ensureDb();
  const record = db.users[userId];
  return record ? toPublicProfile(record) : null;
}

export function getUserHistory(userId: string): UploadHistoryItem[] {
  const db = ensureDb();
  return db.history[userId] ?? [];
}

export function addHistoryItem(
  userId: string,
  item: UploadHistoryItem
): UploadHistoryItem[] {
  const db = ensureDb();
  const list = db.history[userId] ?? [];
  const filtered = list.filter((i) => i.id !== item.id);
  const next = [item, ...filtered].slice(0, 500);
  db.history[userId] = next;
  writeDb(db);
  return next;
}

export function deleteHistoryItem(
  userId: string,
  id: string
): UploadHistoryItem[] {
  const db = ensureDb();
  const list = db.history[userId] ?? [];
  const next = list.filter((i) => i.id !== id);
  db.history[userId] = next;
  writeDb(db);
  return next;
}

export function patchHistoryModeration(
  userId: string,
  updates: Record<
    string,
    { status: UploadHistoryItem["moderationStatus"]; reason: string | null }
  >
): UploadHistoryItem[] {
  const db = ensureDb();
  const list = db.history[userId] ?? [];
  const next = list.map((item) =>
    updates[item.assetId]
      ? {
          ...item,
          moderationStatus: updates[item.assetId].status,
          moderationReason: updates[item.assetId].reason,
        }
      : item
  );
  db.history[userId] = next;
  writeDb(db);
  return next;
}

function pruneActiveSessions(
  sessions: Record<string, ActiveSessionRecord>,
  now: number
): Record<string, ActiveSessionRecord> {
  const next: Record<string, ActiveSessionRecord> = {};
  for (const [key, val] of Object.entries(sessions)) {
    if (now - val.lastSeen <= ACTIVE_WINDOW_MS) {
      next[key] = val;
    }
  }
  return next;
}

export function recordStatsPing(params: {
  sessionId: string;
  isNewVisit: boolean;
  ip: string;
  location: string;
  username?: string;
}): { activeUsers: number; totalVisits: number } {
  const db = ensureDb();
  const now = Date.now();
  const pruned = pruneActiveSessions(db.stats.activeSessions, now);

  pruned[params.sessionId] = {
    lastSeen: now,
    ip: params.ip,
    location: params.location,
    username: params.username,
  };
  db.stats.activeSessions = pruned;

  if (params.isNewVisit) {
    db.stats.totalVisits += 1;
    db.stats.visitLogs = [
      {
        timestamp: new Date(now).toISOString(),
        ip: params.ip,
        location: params.location,
        username: params.username,
      },
      ...db.stats.visitLogs,
    ].slice(0, 200);
  }

  writeDb(db);
  return {
    activeUsers: Object.keys(pruned).length,
    totalVisits: db.stats.totalVisits,
  };
}

export function getPublicStats(): {
  activeUsers: number;
  totalVisits: number;
} {
  const db = ensureDb();
  const now = Date.now();
  const pruned = pruneActiveSessions(db.stats.activeSessions, now);
  if (Object.keys(pruned).length !== Object.keys(db.stats.activeSessions).length) {
    db.stats.activeSessions = pruned;
    writeDb(db);
  }
  return {
    activeUsers: Object.keys(pruned).length,
    totalVisits: db.stats.totalVisits,
  };
}
