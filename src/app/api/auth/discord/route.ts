import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  getRedirectUri,
  isDiscordIdentifyConfigured,
  OAUTH_LOCALE_COOKIE,
  OAUTH_STATE_COOKIE,
} from "@/lib/discord-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const locale = req.nextUrl.searchParams.get("locale") === "en" ? "en" : "id";

  if (!isDiscordIdentifyConfigured()) {
    return NextResponse.redirect(new URL(`/${locale}`, req.url));
  }

  const state = crypto.randomBytes(16).toString("hex");
  const authorizeUrl = new URL("https://discord.com/api/oauth2/authorize");
  authorizeUrl.searchParams.set(
    "client_id",
    process.env.DISCORD_CLIENT_ID!.trim()
  );
  authorizeUrl.searchParams.set("redirect_uri", getRedirectUri(req));
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("scope", "identify");
  authorizeUrl.searchParams.set("state", state);

  const res = NextResponse.redirect(authorizeUrl.toString());
  res.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  res.cookies.set(OAUTH_LOCALE_COOKIE, locale, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}
