import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/server-crypto";
import { loginAccount } from "@/lib/server-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      username?: string;
      password?: string;
    };

    const rawUsername = body?.username?.trim().replace(/^@+/, "");
    const password = body?.password ?? "";

    if (!rawUsername || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const result = loginAccount({
      username: `@${rawUsername}`,
      password,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    const res = NextResponse.json({ ok: true, user: result.user });
    if (result.user.userId) {
      setSessionCookie(res, result.user.userId);
    }
    return res;
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Gagal masuk ke akun.",
      },
      { status: 500 }
    );
  }
}
