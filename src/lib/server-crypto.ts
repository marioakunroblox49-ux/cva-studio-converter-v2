import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { NextRequest, NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "cva_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const DATA_DIR = path.join(process.cwd(), "data");
const SECRET_FILE_PATH = path.join(DATA_DIR, ".secret.key");

let cachedMasterSecret: string | null = null;

function getMasterSecret(): string {
  if (cachedMasterSecret) return cachedMasterSecret;

  const envSecret =
    process.env.ENCRYPTION_KEY?.trim() || process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    cachedMasterSecret = envSecret;
    return cachedMasterSecret;
  }

  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(SECRET_FILE_PATH)) {
      const existing = fs.readFileSync(SECRET_FILE_PATH, "utf8").trim();
      if (existing.length >= 32) {
        cachedMasterSecret = existing;
        return cachedMasterSecret;
      }
    }
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(SECRET_FILE_PATH, generated, {
      encoding: "utf8",
      mode: 0o600,
    });
    cachedMasterSecret = generated;
    return cachedMasterSecret;
  } catch {
    cachedMasterSecret = "cva-studio-v2-fallback-master-secret-key-2027";
    return cachedMasterSecret;
  }
}

function getAesKey(): Buffer {
  return crypto
    .createHash("sha256")
    .update(`aes-256-gcm:${getMasterSecret()}`)
    .digest();
}

function getHmacKey(): Buffer {
  return crypto
    .createHash("sha256")
    .update(`session-hmac:${getMasterSecret()}`)
    .digest();
}

export function isPlaceholderOrMaskedApiKey(value?: string | null): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return (
    trimmed === "__SERVER_SAVED__" ||
    trimmed.startsWith("••••") ||
    trimmed === "******" ||
    trimmed === "----"
  );
}

export function maskApiKeyValue(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return "----";
  if (trimmed.length <= 6) return "••••••••";
  return `••••••••${trimmed.slice(-4)}`;
}

/**
 * Encrypts a plaintext Roblox Open Cloud API Key using AES-256-GCM.
 */
export function encryptApiKey(plainText: string): string {
  const clean = plainText.trim();
  if (!clean) return "";
  if (clean.startsWith("enc:v1:")) return clean;

  const key = getAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(clean, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return `enc:v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypts an AES-256-GCM encrypted Roblox Open Cloud API Key on the server.
 */
export function decryptApiKey(storedPayload?: string | null): string {
  if (!storedPayload) return "";
  const trimmed = storedPayload.trim();
  if (!trimmed) return "";

  if (!trimmed.startsWith("enc:v1:")) {
    // Graceful support if any legacy plaintext value exists
    return trimmed;
  }

  const parts = trimmed.split(":");
  if (parts.length !== 5) return "";
  const [, , ivHex, tagHex, cipherHex] = parts;

  try {
    const key = getAesKey();
    const iv = Buffer.from(ivHex, "hex");
    const tag = Buffer.from(tagHex, "hex");
    const ciphertext = Buffer.from(cipherHex, "hex");

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}

export function createSessionToken(userId: string): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = JSON.stringify({
    uid: userId,
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
  });
  const payloadB64 = Buffer.from(payload, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getHmacKey())
    .update(payloadB64)
    .digest("base64url");
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token?: string | null): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;

  const expectedSig = crypto
    .createHmac("sha256", getHmacKey())
    .update(payloadB64)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { uid?: string; exp?: number };
    const nowSec = Math.floor(Date.now() / 1000);
    if (!parsed.uid || (parsed.exp && parsed.exp < nowSec)) {
      return null;
    }
    return parsed.uid;
  } catch {
    return null;
  }
}

export function setSessionCookie(res: NextResponse, userId: string): void {
  const token = createSessionToken(userId);
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function getSessionUserId(req: NextRequest): string | null {
  const cookieVal = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(cookieVal);
}
