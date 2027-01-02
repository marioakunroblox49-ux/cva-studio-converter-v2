import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/server-crypto";
import { registerAccount, upsertUser } from "@/lib/server-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      userId?: string;
      displayName?: string;
      username?: string;
      password?: string;
      isEdit?: boolean;
    };

    const displayName = body?.displayName?.trim();
    const rawUsername = body?.username?.trim().replace(/^@+/, "");
    const password = body?.password ?? "";

    if (!displayName || !rawUsername) {
      return NextResponse.json(
        { error: "Nama lengkap dan username wajib diisi." },
        { status: 400 }
      );
    }

    const username = `@${rawUsername.replace(/\s+/g, "")}`;

    if (body.isEdit && body.userId) {
      const updated = upsertUser({
        userId: body.userId,
        displayName,
        username,
        avatarUrl: null,
        joinedAt: new Date().toISOString(),
        mode: "manual",
      });
      if (!updated.ok) {
        return NextResponse.json({ error: updated.error }, { status: 409 });
      }
      const res = NextResponse.json({ ok: true, user: updated.user });
      if (updated.user.userId) {
        setSessionCookie(res, updated.user.userId);
      }
      return res;
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password minimal 6 karakter." },
        { status: 400 }
      );
    }

    const result = registerAccount({ displayName, username, password });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }

    const res = NextResponse.json({ ok: true, user: result.user });
    if (result.user.userId) {
      setSessionCookie(res, result.user.userId);
    }
    return res;
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal mendaftarkan akun.",
      },
      { status: 500 }
    );
  }
}
