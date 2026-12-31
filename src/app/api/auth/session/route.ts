import { NextRequest, NextResponse } from "next/server";
import {
  isDiscordIdentifyConfigured,
  OAUTH_PROFILE_COOKIE,
  verifyProfileCookie,
} from "@/lib/discord-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const configured = isDiscordIdentifyConfigured();
  const profile = verifyProfileCookie(
    req.cookies.get(OAUTH_PROFILE_COOKIE)?.value
  );

  return NextResponse.json({
    configured,
    profile,
  });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(OAUTH_PROFILE_COOKIE);
  return res;
}
