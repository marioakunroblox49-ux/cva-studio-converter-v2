import { NextRequest, NextResponse } from "next/server";
import { getUserById } from "@/lib/server-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId")?.trim();
  if (!userId) {
    return NextResponse.json(
      { error: "userId wajib diisi." },
      { status: 400 }
    );
  }

  const user = getUserById(userId);
  return NextResponse.json({ ok: Boolean(user), user });
}
