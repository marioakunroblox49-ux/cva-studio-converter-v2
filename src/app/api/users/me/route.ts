import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId, setSessionCookie } from "@/lib/server-crypto";
import { getUserById } from "@/lib/server-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const cookieUserId = getSessionUserId(req);
  const queryUserId = req.nextUrl.searchParams.get("userId")?.trim();
  const userId = cookieUserId || queryUserId;

  if (!userId) {
    return NextResponse.json({ ok: false, user: null }, { status: 200 });
  }

  const user = getUserById(userId);
  if (!user) {
    return NextResponse.json({ ok: false, user: null }, { status: 200 });
  }

  const res = NextResponse.json({ ok: true, user });
  // Ensure HttpOnly session cookie is refreshed/synced for legacy sessions
  if (!cookieUserId && user.userId) {
    setSessionCookie(res, user.userId);
  }
  return res;
}
