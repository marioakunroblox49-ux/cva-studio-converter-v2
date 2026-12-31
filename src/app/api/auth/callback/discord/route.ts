import { NextRequest, NextResponse } from "next/server";
import {
  getRedirectUri,
  isDiscordIdentifyConfigured,
  OAUTH_LOCALE_COOKIE,
  OAUTH_PROFILE_COOKIE,
  OAUTH_STATE_COOKIE,
  signProfileCookie,
} from "@/lib/discord-oauth";
import type { CvaDiscordProfile } from "@/types/audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface DiscordTokenRes {
  access_token?: string;
}

interface DiscordMeRes {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
}

export async function GET(req: NextRequest) {
  const locale =
    req.cookies.get(OAUTH_LOCALE_COOKIE)?.value === "en" ? "en" : "id";

  if (!isDiscordIdentifyConfigured()) {
    return NextResponse.redirect(new URL(`/${locale}`, req.url));
  }

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const expectedState = req.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL(`/${locale}`, req.url));
  }

  try {
    const tokenRes = await fetch("https://discord.com/api/v10/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID!.trim(),
        client_secret: process.env.DISCORD_CLIENT_SECRET!.trim(),
        grant_type: "authorization_code",
        code,
        redirect_uri: getRedirectUri(req),
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL(`/${locale}`, req.url));
    }

    const tokenData = (await tokenRes.json()) as DiscordTokenRes;
    if (!tokenData.access_token) {
      return NextResponse.redirect(new URL(`/${locale}`, req.url));
    }

    const userRes = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userRes.ok) {
      return NextResponse.redirect(new URL(`/${locale}`, req.url));
    }

    const me = (await userRes.json()) as DiscordMeRes;
    const avatarUrl = me.avatar
      ? `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=128`
      : null;

    const profile: CvaDiscordProfile = {
      displayName: me.global_name?.trim() || me.username,
      username: `@${me.username.replace(/^@+/, "")}`,
      avatarUrl,
      joinedAt: new Date().toISOString(),
      mode: "oauth",
    };

    const res = NextResponse.redirect(new URL(`/${locale}`, req.url));
    res.cookies.set(OAUTH_PROFILE_COOKIE, signProfileCookie(profile), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    res.cookies.delete(OAUTH_STATE_COOKIE);
    res.cookies.delete(OAUTH_LOCALE_COOKIE);
    return res;
  } catch {
    return NextResponse.redirect(new URL(`/${locale}`, req.url));
  }
}
