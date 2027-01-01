import fs from "node:fs";
import path from "node:path";
import type { CvaDiscordProfile, UploadHistoryItem } from "@/types/audio";

export interface DatabaseSchema {
  users: Record<string, CvaDiscordProfile>;
  history: Record<string, UploadHistoryItem[]>;
}

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");

function ensureDb(): DatabaseSchema {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const initial: DatabaseSchema = { users: {}, history: {} };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }

  try {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: parsed.users ?? {},
      history: parsed.history ?? {},
    };
  } catch {
    return { users: {}, history: {} };
  }
}

function writeDb(db: DatabaseSchema): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpPath, DB_PATH);
}

export function normalizeUserId(username: string): string {
  const slug = username
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9_.-]/g, "_");
  return slug ? `cva_${slug}` : `cva_user_${Date.now()}`;
}

export function upsertUser(profile: CvaDiscordProfile): CvaDiscordProfile {
  const db = ensureDb();
  const userId = profile.userId || normalizeUserId(profile.username);
  const existing = db.users[userId];
  const saved: CvaDiscordProfile = {
    ...existing,
    ...profile,
    userId,
    joinedAt: existing?.joinedAt || profile.joinedAt || new Date().toISOString(),
  };
  db.users[userId] = saved;
  writeDb(db);
  return saved;
}

export function getUserById(userId: string): CvaDiscordProfile | null {
  const db = ensureDb();
  return db.users[userId] ?? null;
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
