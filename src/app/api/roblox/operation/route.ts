import { NextRequest, NextResponse } from "next/server";
import { resolveEffectiveRobloxApiKey } from "@/lib/server-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROBLOX_OPERATIONS_BASE = "https://apis.roblox.com/assets/v1/operations";

export async function GET(req: NextRequest) {
  try {
    const apiKey = resolveEffectiveRobloxApiKey(
      req,
      req.headers.get("x-api-key")
    );
    if (!apiKey) {
      return NextResponse.json(
        { error: "401 Unauthorized: API Key belum tersimpan di akun." },
        { status: 401 }
      );
    }

    const operationId = req.nextUrl.searchParams.get("operationId")?.trim();
    if (!operationId) {
      return NextResponse.json(
        { error: "400 Bad Request: Query parameter operationId wajib diisi." },
        { status: 400 }
      );
    }

    // operationId may come as "operations/<uuid>" or "<uuid>"
    const cleanId = operationId.replace(/^operations\//, "");
    const robloxRes = await fetch(
      `${ROBLOX_OPERATIONS_BASE}/${encodeURIComponent(cleanId)}`,
      {
        method: "GET",
        headers: {
          "x-api-key": apiKey,
        },
      }
    );

    const responseText = await robloxRes.text();
    let responseJson: Record<string, unknown> = {};
    try {
      responseJson = responseText
        ? (JSON.parse(responseText) as Record<string, unknown>)
        : {};
    } catch {
      responseJson = { message: responseText };
    }

    if (!robloxRes.ok) {
      const detail =
        (typeof responseJson.message === "string" && responseJson.message) ||
        responseText;
      return NextResponse.json(
        {
          error: `${robloxRes.status} Error: ${detail || "Gagal memeriksa status operasi."}`,
          status: robloxRes.status,
        },
        { status: robloxRes.status }
      );
    }

    return NextResponse.json(responseJson, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal proxy error";
    return NextResponse.json(
      { error: `500 Proxy Error: ${message}` },
      { status: 500 }
    );
  }
}
