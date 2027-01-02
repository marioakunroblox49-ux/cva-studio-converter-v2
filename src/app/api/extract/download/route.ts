import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { downloadAudioWithRetry } from "@/lib/ytdlp-server";
import { UrlSecurityError, validateExternalMediaUrl } from "@/lib/urlSecurity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const tempDir = path.join(os.tmpdir(), `cva_extract_${uid}`);

  try {
    const body = (await req.json()) as {
      url?: string;
      downloadTarget?: string;
    };
    const rawUrl = (body?.url || "").trim();
    const rawTarget = (body?.downloadTarget || rawUrl).trim();

    if (!rawTarget) {
      return NextResponse.json(
        { error: "Target URL wajib diisi." },
        { status: 400 }
      );
    }

    if (rawUrl) {
      validateExternalMediaUrl(rawUrl);
    }
    const target = rawTarget.startsWith("ytsearch")
      ? rawTarget
      : validateExternalMediaUrl(rawTarget);

    fs.mkdirSync(tempDir, { recursive: true });
    const outputTemplate = path.join(tempDir, "audio.%(ext)s");

    await downloadAudioWithRetry(target, outputTemplate);

    const files = fs.readdirSync(tempDir);
    if (files.length === 0) {
      return NextResponse.json(
        { error: "File audio hasil ekstraksi tidak ditemukan." },
        { status: 500 }
      );
    }

    const fileName = files[0];
    const filePath = path.join(tempDir, fileName);
    const buffer = fs.readFileSync(filePath);
    const ext = path.extname(fileName).toLowerCase().replace(".", "") || "webm";

    const mimeMap: Record<string, string> = {
      mp3: "audio/mpeg",
      m4a: "audio/mp4",
      ogg: "audio/ogg",
      opus: "audio/ogg",
      wav: "audio/wav",
      webm: "audio/webm",
    };

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeMap[ext] || "application/octet-stream",
        "X-Audio-Ext": ext,
      },
    });
  } catch (err) {
    if (err instanceof UrlSecurityError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message =
      err instanceof Error ? err.message : "Gagal mengunduh audio dari link.";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup errors
    }
  }
}
