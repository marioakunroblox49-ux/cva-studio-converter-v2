import { NextRequest, NextResponse } from "next/server";
import { resolveEffectiveRobloxApiKey } from "@/lib/server-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROBLOX_TEST_OPERATION_URL =
  "https://apis.roblox.com/assets/v1/operations/00000000-0000-0000-0000-000000000000";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      apiKey?: string;
      profileId?: string;
    };
    const apiKey = resolveEffectiveRobloxApiKey(
      req,
      body?.apiKey,
      body?.profileId
    );

    if (!apiKey) {
      return NextResponse.json(
        {
          ok: false,
          status: 401,
          message: "401 Unauthorized: API Key tidak boleh kosong.",
        },
        { status: 401 }
      );
    }

    const res = await fetch(ROBLOX_TEST_OPERATION_URL, {
      method: "GET",
      headers: {
        "x-api-key": apiKey,
      },
    });

    if (res.status === 401) {
      return NextResponse.json(
        {
          ok: false,
          status: 401,
          message: "401 Unauthorized: API Key tidak valid atau dicabut.",
        },
        { status: 401 }
      );
    }

    if (res.status === 403) {
      return NextResponse.json(
        {
          ok: false,
          status: 403,
          message:
            "403 Forbidden: API Key tidak memiliki permission assets:read / assets:write.",
        },
        { status: 403 }
      );
    }

    if (res.status === 429) {
      return NextResponse.json(
        {
          ok: false,
          status: 429,
          message: "429 Too Many Requests: Rate limit Roblox Open Cloud aktif.",
        },
        { status: 429 }
      );
    }

    // 404 or 400 on dummy operation ID means authentication succeeded
    if (res.status === 404 || res.status === 400 || res.ok) {
      return NextResponse.json({
        ok: true,
        status: 200,
        message:
          "Koneksi terverifikasi. API Key aktif dan terautentikasi ke Roblox Open Cloud.",
      });
    }

    const text = await res.text();
    return NextResponse.json(
      {
        ok: false,
        status: res.status,
        message: `${res.status} Error: ${text || "Respon tidak terduga dari Roblox."}`,
      },
      { status: res.status }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Network error";
    return NextResponse.json(
      {
        ok: false,
        status: 500,
        message: `500 Proxy Error: ${message}`,
      },
      { status: 500 }
    );
  }
}
