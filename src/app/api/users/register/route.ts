import { NextRequest, NextResponse } from "next/server";
import { normalizeUserId, upsertUser } from "@/lib/server-db";
import type { CvaDiscordProfile } from "@/types/audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<CvaDiscordProfile>;
    const displayName = body?.displayName?.trim();
    const rawUsername = body?.username?.trim().replace(/^@+/, "");

    if (!displayName || !rawUsername) {
      return NextResponse.json(
        { error: "Display Name dan Username Discord wajib diisi." },
        { status: 400 }
      );
    }

    const username = `@${rawUsername}`;
    const userId = body.userId?.trim() || normalizeUserId(username);

    const saved = upsertUser({
      userId,
      displayName,
      username,
      avatarUrl: null,
      joinedAt: body.joinedAt || new Date().toISOString(),
      mode: "manual",
    });

    return NextResponse.json({ ok: true, user: saved });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal mendaftarkan profil.",
      },
      { status: 500 }
    );
  }
}
