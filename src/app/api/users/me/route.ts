import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/server-crypto";
import { getUserById } from "@/lib/server-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const cookieUserId = getSessionUserId(req);
  if (!cookieUserId) {
    return NextResponse.json({ ok: false, user: null }, { status: 200 });
  }

  const user = getUserById(cookieUserId);
  if (!user) {
    return NextResponse.json({ ok: false, user: null }, { status: 200 });
  }

  return NextResponse.json({ ok: true, user });
}
