import crypto from "node:crypto";
import { NextRequest } from "next/server";
import type { CvaDiscordProfile } from "@/types/audio";

export const OAUTH_PROFILE_COOKIE = "cva_discord_oauth_profile";
export const OAUTH_STATE_COOKIE = "cva_discord_oauth_state";
export const OAUTH_LOCALE_COOKIE = "cva_discord_oauth_locale";

function getSecret(): string {
  return (
    process.env.AUTH_SESSION_SECRET?.trim() ||
    process.env.DISCORD_CLIENT_SECRET?.trim() ||
    "cva-studio-converter-v2-profile-secret"
  );
}

export function isDiscordIdentifyConfigured(): boolean {
  return Boolean(
    process.env.DISCORD_CLIENT_ID?.trim() &&
      process.env.DISCORD_CLIENT_SECRET?.trim()
  );
}

export function getRedirectUri(req: NextRequest): string {
  const configured = process.env.DISCORD_REDIRECT_URI?.trim();
  if (configured) return configured;
  return `${req.nextUrl.origin}/api/auth/callback/discord`;
}

export function signProfileCookie(profile: CvaDiscordProfile): string {
  const data = Buffer.from(JSON.stringify(profile), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifyProfileCookie(
  token: string | undefined
): CvaDiscordProfile | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(data)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (
    sigBuf.length !== expBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expBuf)
  ) {
    return null;
  }

  try {
    return JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as CvaDiscordProfile;
  } catch {
    return null;
  }
}
