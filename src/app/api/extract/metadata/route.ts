import { NextRequest, NextResponse } from "next/server";
import { extractUrlMetadata } from "@/lib/ytdlp-server";
import { UrlSecurityError, validateExternalMediaUrl } from "@/lib/urlSecurity";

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

    const safeUrl = validateExternalMediaUrl(url);
    const items = await extractUrlMetadata(safeUrl);
    return NextResponse.json({ items });
  } catch (err) {
    if (err instanceof UrlSecurityError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message =
      err instanceof Error ? err.message : "Gagal mengambil metadata link.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
