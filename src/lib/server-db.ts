import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { NextRequest } from "next/server";
import {
  decryptApiKey,
  encryptApiKey,
  getSessionUserId,
  isPlaceholderOrMaskedApiKey,
  maskApiKeyValue,
} from "./server-crypto";
import type {
  CvaDiscordProfile,
  OwnerType,
  RobloxApiProfile,
  UploadHistoryItem,
} from "@/types/audio";

export interface StoredEncryptedApiProfile {
  id: string;
  label: string;
  encryptedApiKey: string;
  maskedApiKey: string;
  ownerType: OwnerType;
  ownerId: string;
  ownerName?: string;
  isConnected: boolean;
  lastUsedAt: string;
}

export interface StoredUserSettings {
  userId: string;
  encryptedRobloxApiKey: string | null;
  maskedApiKey: string | null;
  robloxCreatorId: string;
  creatorType: OwnerType;
  targetName?: string;
  activeProfileId: string | null;
  profiles: StoredEncryptedApiProfile[];
  concurrency: 1 | 2 | 3 | 4 | 5;
  delayMs: number;
  updatedAt: string;
}

export interface PublicUserSettingsResponse {
  hasApiKey: boolean;
  maskedApiKey: string | null;
  robloxCreatorId: string;
  creatorType: OwnerType;
  targetName?: string;
  activeProfileId: string | null;
  profiles: RobloxApiProfile[];
  concurrency: 1 | 2 | 3 | 4 | 5;
  delayMs: number;
  updatedAt: string | null;
}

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
  userSettings: Record<string, StoredUserSettings>;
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
      userSettings: {},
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
      userSettings: parsed.userSettings ?? {},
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
      userSettings: {},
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
  const list = [...(db.history[userId] ?? [])];
  list.sort(
    (a, b) =>
      new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
  );
  return list;
}

export function addHistoryItem(
  userId: string,
  item: UploadHistoryItem
): UploadHistoryItem[] {
  const db = ensureDb();
  const list = db.history[userId] ?? [];
  const filtered = list.filter(
    (i) =>
      i.id !== item.id &&
      !(Boolean(item.assetId) && i.assetId === item.assetId)
  );
  const next = [item, ...filtered].slice(0, 500);
  next.sort(
    (a, b) =>
      new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
  );
  db.history[userId] = next;
  writeDb(db);
  return next;
}

function getOrCreateStoredSettings(
  db: DatabaseSchema,
  userId: string
): StoredUserSettings {
  const existing = db.userSettings[userId];
  if (existing) {
    return {
      ...existing,
      profiles: Array.isArray(existing.profiles) ? existing.profiles : [],
      concurrency: existing.concurrency ?? 3,
      delayMs: typeof existing.delayMs === "number" ? existing.delayMs : 0,
    };
  }
  return {
    userId,
    encryptedRobloxApiKey: null,
    maskedApiKey: null,
    robloxCreatorId: "",
    creatorType: "user",
    activeProfileId: null,
    profiles: [],
    concurrency: 3,
    delayMs: 0,
    updatedAt: new Date().toISOString(),
  };
}

function syncActiveFieldsFromProfiles(
  record: StoredUserSettings
): StoredUserSettings {
  const validActive =
    record.profiles.find((p) => p.id === record.activeProfileId) ??
    record.profiles[0] ??
    null;

  if (!validActive) {
    return {
      ...record,
      activeProfileId: null,
      encryptedRobloxApiKey: null,
      maskedApiKey: null,
      robloxCreatorId: "",
      targetName: undefined,
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    ...record,
    activeProfileId: validActive.id,
    encryptedRobloxApiKey: validActive.encryptedApiKey,
    maskedApiKey: validActive.maskedApiKey,
    robloxCreatorId: validActive.ownerId,
    creatorType: validActive.ownerType,
    targetName: validActive.ownerName || validActive.label,
    updatedAt: new Date().toISOString(),
  };
}

function toPublicUserSettings(
  record: StoredUserSettings | undefined
): PublicUserSettingsResponse {
  if (!record) {
    return {
      hasApiKey: false,
      maskedApiKey: null,
      robloxCreatorId: "",
      creatorType: "user",
      activeProfileId: null,
      profiles: [],
      concurrency: 3,
      delayMs: 0,
      updatedAt: null,
    };
  }

  const publicProfiles: RobloxApiProfile[] = (record.profiles ?? []).map(
    (p) => ({
      id: p.id,
      label: p.label,
      // NEVER expose plaintext API key to public response
      apiKey: "",
      hasApiKey: Boolean(p.encryptedApiKey),
      maskedApiKey: p.maskedApiKey,
      ownerType: p.ownerType,
      ownerId: p.ownerId,
      ownerName: p.ownerName,
      isConnected: p.isConnected,
      lastUsedAt: p.lastUsedAt,
    })
  );

  return {
    hasApiKey: Boolean(record.encryptedRobloxApiKey),
    maskedApiKey: record.maskedApiKey,
    robloxCreatorId: record.robloxCreatorId,
    creatorType: record.creatorType,
    targetName: record.targetName,
    activeProfileId: record.activeProfileId,
    profiles: publicProfiles,
    concurrency: record.concurrency ?? 3,
    delayMs: typeof record.delayMs === "number" ? record.delayMs : 0,
    updatedAt: record.updatedAt ?? null,
  };
}

export function getPublicUserSettings(
  userId: string
): PublicUserSettingsResponse {
  const db = ensureDb();
  return toPublicUserSettings(db.userSettings[userId]);
}

export function saveUserApiProfile(
  userId: string,
  params: {
    id?: string;
    label: string;
    apiKey?: string;
    ownerType: OwnerType;
    ownerId: string;
    ownerName?: string;
    isConnected?: boolean;
  }
): PublicUserSettingsResponse {
  const db = ensureDb();
  let settings = getOrCreateStoredSettings(db, userId);
  const now = new Date().toISOString();

  const existingIdx = params.id
    ? settings.profiles.findIndex((p) => p.id === params.id)
    : -1;
  const hasFreshKey =
    Boolean(params.apiKey) && !isPlaceholderOrMaskedApiKey(params.apiKey);

  if (existingIdx >= 0) {
    const prev = settings.profiles[existingIdx];
    const nextEnc = hasFreshKey
      ? encryptApiKey(params.apiKey!)
      : prev.encryptedApiKey;
    const nextMask = hasFreshKey
      ? maskApiKeyValue(params.apiKey!)
      : prev.maskedApiKey;

    const updatedProf: StoredEncryptedApiProfile = {
      ...prev,
      label: params.label.trim() || prev.label,
      encryptedApiKey: nextEnc,
      maskedApiKey: nextMask,
      ownerType: params.ownerType,
      ownerId: params.ownerId.trim(),
      ownerName:
        params.ownerName !== undefined
          ? params.ownerName
          : prev.ownerId === params.ownerId.trim() &&
              prev.ownerType === params.ownerType
            ? prev.ownerName
            : undefined,
      isConnected:
        params.isConnected !== undefined
          ? params.isConnected
          : hasFreshKey
            ? false
            : prev.isConnected,
      lastUsedAt: now,
    };

    const nextProfiles = [...settings.profiles];
    nextProfiles[existingIdx] = updatedProf;
    settings = syncActiveFieldsFromProfiles({
      ...settings,
      profiles: nextProfiles,
      activeProfileId: updatedProf.id,
    });
  } else {
    if (!hasFreshKey) {
      throw new Error("API Key wajib diisi saat menambah profil baru.");
    }
    const newId = params.id || `prof_${crypto.randomUUID()}`;
    const created: StoredEncryptedApiProfile = {
      id: newId,
      label:
        params.label.trim() ||
        (params.ownerType === "group"
          ? `Group ${params.ownerId.trim()}`
          : `User ${params.ownerId.trim()}`),
      encryptedApiKey: encryptApiKey(params.apiKey!),
      maskedApiKey: maskApiKeyValue(params.apiKey!),
      ownerType: params.ownerType,
      ownerId: params.ownerId.trim(),
      ownerName: params.ownerName,
      isConnected: Boolean(params.isConnected),
      lastUsedAt: now,
    };
    settings = syncActiveFieldsFromProfiles({
      ...settings,
      profiles: [...settings.profiles, created],
      activeProfileId: created.id,
    });
  }

  db.userSettings[userId] = settings;
  writeDb(db);
  return toPublicUserSettings(settings);
}

export function switchUserApiProfile(
  userId: string,
  profileId: string
): PublicUserSettingsResponse {
  const db = ensureDb();
  const settings = getOrCreateStoredSettings(db, userId);
  const now = new Date().toISOString();
  const nextProfiles = settings.profiles.map((p) =>
    p.id === profileId ? { ...p, lastUsedAt: now } : p
  );
  const synced = syncActiveFieldsFromProfiles({
    ...settings,
    profiles: nextProfiles,
    activeProfileId: profileId,
  });
  db.userSettings[userId] = synced;
  writeDb(db);
  return toPublicUserSettings(synced);
}

export function deleteUserApiProfile(
  userId: string,
  profileId: string
): PublicUserSettingsResponse {
  const db = ensureDb();
  const settings = getOrCreateStoredSettings(db, userId);
  const nextProfiles = settings.profiles.filter((p) => p.id !== profileId);
  const nextActive =
    settings.activeProfileId === profileId
      ? (nextProfiles[0]?.id ?? null)
      : settings.activeProfileId;
  const synced = syncActiveFieldsFromProfiles({
    ...settings,
    profiles: nextProfiles,
    activeProfileId: nextActive,
  });
  db.userSettings[userId] = synced;
  writeDb(db);
  return toPublicUserSettings(synced);
}

export function updateUserProfileMeta(
  userId: string,
  profileId: string,
  patch: { isConnected?: boolean; ownerName?: string }
): PublicUserSettingsResponse {
  const db = ensureDb();
  const settings = getOrCreateStoredSettings(db, userId);
  const nextProfiles = settings.profiles.map((p) =>
    p.id === profileId
      ? {
          ...p,
          ...(patch.isConnected !== undefined
            ? { isConnected: patch.isConnected }
            : {}),
          ...(patch.ownerName !== undefined
            ? { ownerName: patch.ownerName }
            : {}),
        }
      : p
  );
  const synced = syncActiveFieldsFromProfiles({
    ...settings,
    profiles: nextProfiles,
  });
  db.userSettings[userId] = synced;
  writeDb(db);
  return toPublicUserSettings(synced);
}

export function updateUserConcurrency(
  userId: string,
  concurrency: 1 | 2 | 3 | 4 | 5,
  delayMs: number
): PublicUserSettingsResponse {
  const db = ensureDb();
  const settings = getOrCreateStoredSettings(db, userId);
  const updated: StoredUserSettings = {
    ...settings,
    concurrency,
    delayMs,
    updatedAt: new Date().toISOString(),
  };
  db.userSettings[userId] = updated;
  writeDb(db);
  return toPublicUserSettings(updated);
}

export function migrateLocalProfilesIfEmpty(
  userId: string,
  localProfiles: {
    id?: string;
    label?: string;
    apiKey?: string;
    ownerType?: OwnerType;
    ownerId?: string;
    ownerName?: string;
    isConnected?: boolean;
    lastUsedAt?: string;
  }[],
  activeProfileId?: string | null
): PublicUserSettingsResponse {
  const db = ensureDb();
  const settings = getOrCreateStoredSettings(db, userId);
  if (settings.profiles.length > 0) {
    return toPublicUserSettings(settings);
  }

  const validEncrypted: StoredEncryptedApiProfile[] = [];
  for (const raw of localProfiles) {
    if (!raw.apiKey || isPlaceholderOrMaskedApiKey(raw.apiKey) || !raw.ownerId) {
      continue;
    }
    const ownerType: OwnerType = raw.ownerType === "group" ? "group" : "user";
    validEncrypted.push({
      id: raw.id || `prof_${crypto.randomUUID()}`,
      label:
        raw.label?.trim() ||
        (ownerType === "group" ? `Group ${raw.ownerId}` : `User ${raw.ownerId}`),
      encryptedApiKey: encryptApiKey(raw.apiKey),
      maskedApiKey: maskApiKeyValue(raw.apiKey),
      ownerType,
      ownerId: raw.ownerId.trim(),
      ownerName: raw.ownerName,
      isConnected: Boolean(raw.isConnected),
      lastUsedAt: raw.lastUsedAt || new Date().toISOString(),
    });
  }

  if (validEncrypted.length === 0) {
    return toPublicUserSettings(settings);
  }

  const synced = syncActiveFieldsFromProfiles({
    ...settings,
    profiles: validEncrypted,
    activeProfileId: activeProfileId || validEncrypted[0].id,
  });
  db.userSettings[userId] = synced;
  writeDb(db);
  return toPublicUserSettings(synced);
}

/**
 * Server-only helper: decrypts the active (or specified profileId) Roblox API Key for userId.
 */
export function getDecryptedUserRobloxCredentials(
  userId: string,
  profileId?: string | null
): {
  apiKey: string;
  ownerType: OwnerType;
  ownerId: string;
  ownerName?: string;
  profileLabel: string;
} | null {
  const db = ensureDb();
  const settings = db.userSettings[userId];
  if (!settings) return null;

  const targetProfile = profileId
    ? settings.profiles.find((p) => p.id === profileId)
    : settings.profiles.find((p) => p.id === settings.activeProfileId) ??
      settings.profiles[0];

  if (targetProfile) {
    const plain = decryptApiKey(targetProfile.encryptedApiKey);
    if (!plain) return null;
    return {
      apiKey: plain,
      ownerType: targetProfile.ownerType,
      ownerId: targetProfile.ownerId,
      ownerName: targetProfile.ownerName,
      profileLabel: targetProfile.label,
    };
  }

  if (settings.encryptedRobloxApiKey) {
    const plain = decryptApiKey(settings.encryptedRobloxApiKey);
    if (!plain) return null;
    return {
      apiKey: plain,
      ownerType: settings.creatorType,
      ownerId: settings.robloxCreatorId,
      ownerName: settings.targetName,
      profileLabel: settings.targetName || "Default Profile",
    };
  }

  return null;
}

export function resolveRequestUserId(
  req: NextRequest,
  _ignoredFallback?: string | null
): string | null {
  // Strict Anti-IDOR: ONLY trust the server-verified HttpOnly session cookie
  const fromCookie = getSessionUserId(req);
  if (fromCookie && getUserById(fromCookie)) {
    return fromCookie;
  }
  return null;
}

export function resolveEffectiveRobloxApiKey(
  req: NextRequest,
  providedKey?: string | null,
  profileId?: string | null
): string {
  if (providedKey && !isPlaceholderOrMaskedApiKey(providedKey)) {
    return providedKey.trim();
  }
  const userId = resolveRequestUserId(req);
  if (!userId) return "";
  const creds = getDecryptedUserRobloxCredentials(
    userId,
    profileId || req.headers.get("x-profile-id")?.trim()
  );
  return creds?.apiKey ?? "";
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
  const checkedAt = new Date().toISOString();
  const next = list.map((item) =>
    updates[item.assetId]
      ? {
          ...item,
          moderationStatus: updates[item.assetId].status,
          moderationReason: updates[item.assetId].reason,
          moderationCheckedAt: checkedAt,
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

function computeTotalAudios(history: Record<string, UploadHistoryItem[]>): number {
  let total = 0;
  for (const list of Object.values(history)) {
    if (Array.isArray(list)) {
      total += list.length;
    }
  }
  return total;
}

export function recordStatsPing(params: {
  sessionId: string;
  isNewVisit: boolean;
  ip: string;
  location: string;
  username?: string;
}): {
  activeUsers: number;
  totalUsers: number;
  totalAudios: number;
  totalVisits: number;
} {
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
    totalUsers: Object.keys(db.users).length,
    totalAudios: computeTotalAudios(db.history),
    totalVisits: db.stats.totalVisits,
  };
}

export function getPublicStats(): {
  activeUsers: number;
  totalUsers: number;
  totalAudios: number;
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
    totalUsers: Object.keys(db.users).length,
    totalAudios: computeTotalAudios(db.history),
    totalVisits: db.stats.totalVisits,
  };
}
