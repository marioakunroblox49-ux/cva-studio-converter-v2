import { NextRequest, NextResponse } from "next/server";
import { extractUrlMetadata } from "@/lib/ytdlp-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { url?: string };
    const url = body?.url?.trim();

    if (!url) {
      return NextResponse.json(
        { error: "URL wajib diisi." },
        { status: 400 }
      );
    }

    const items = await extractUrlMetadata(url);
    return NextResponse.json({ items });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal mengambil metadata link.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
