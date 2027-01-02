import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/server-crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  // Only clears the HttpOnly session cookie; NEVER deletes user settings, encrypted API keys, or history in DB.
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
