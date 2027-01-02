import crypto from "node:crypto";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import {
  resolveEffectiveRobloxApiKey,
  resolveRequestUserId,
} from "@/lib/server-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ROBLOX_ASSETS_URL = "https://apis.roblox.com/assets/v1/assets";
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/ogg",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mp4",
  "audio/aac",
  "audio/webm",
  "application/ogg",
]);

const ALLOWED_AUDIO_EXTS = new Set([".ogg", ".mp3", ".wav", ".m4a", ".webm"]);

function isDisallowedExecutableOrScript(headBytes: Uint8Array): boolean {
  if (headBytes.length < 2) return true;
  // MZ (Windows PE/EXE), ELF, shebang #!, HTML <
  if (headBytes[0] === 0x4d && headBytes[1] === 0x5a) return true;
  if (
    headBytes.length >= 4 &&
    headBytes[0] === 0x7f &&
    headBytes[1] === 0x45 &&
    headBytes[2] === 0x4c &&
    headBytes[3] === 0x46
  ) {
    return true;
  }
  if (headBytes[0] === 0x23 && headBytes[1] === 0x21) return true;
  const asciiHead = Buffer.from(headBytes.slice(0, 64))
    .toString("utf8")
    .trimStart()
    .toLowerCase();
  if (
    asciiHead.startsWith("<!doctype") ||
    asciiHead.startsWith("<html") ||
    asciiHead.startsWith("<script") ||
    asciiHead.startsWith("<?php")
  ) {
    return true;
  }
  return false;
}

function sanitizeRobloxAssetName(rawTitle: unknown): string {
  const input = typeof rawTitle === "string" ? rawTitle : "";
  const cleaned = input
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 50)
    .trim();

  return cleaned || "CVA Audio Track";
}

function mapHttpErrorMessage(status: number, rawMessage: string): string {
  switch (status) {
    case 400:
      return `400 Bad Request: ${rawMessage || "Invalid asset request payload or audio format."}`;
    case 401:
      return "401 Unauthorized: API Key tidak valid atau sudah kedaluwarsa.";
    case 403:
      return "403 Forbidden: API Key tidak memiliki permission assets:write atau akses ke User/Group ID.";
    case 429:
      return "429 Too Many Requests: Batas rate-limit Roblox Open Cloud tercapai. Coba kurangi konkurensi atau tambah jeda.";
    default:
      return `${status} Error: ${rawMessage || "Gagal menghubungi Roblox Open Cloud API."}`;
  }
}

export async function POST(req: NextRequest) {
  try {
    const sessionUserId = resolveRequestUserId(req);
    if (!sessionUserId) {
      return NextResponse.json(
        { error: "401 Unauthorized: Sesi login tidak valid atau belum masuk." },
        { status: 401 }
      );
    }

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

    const incomingForm = await req.formData();
    const requestJson = incomingForm.get("request");
    const fileContent = incomingForm.get("fileContent");

    if (typeof requestJson !== "string" || !(fileContent instanceof Blob)) {
      return NextResponse.json(
        {
          error:
            "400 Bad Request: Payload multipart/form-data harus menyertakan 'request' (JSON) dan 'fileContent' (file audio).",
        },
        { status: 400 }
      );
    }

    if (fileContent.size <= 0) {
      return NextResponse.json(
        { error: "400 Bad Request: File audio kosong." },
        { status: 400 }
      );
    }

    if (fileContent.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "413 Payload Too Large: Ukuran file audio melebihi batas 50 MB." },
        { status: 413 }
      );
    }

    const rawName =
      fileContent instanceof File && fileContent.name
        ? fileContent.name
        : "audio.ogg";
    const ext = path.extname(rawName).toLowerCase() || ".ogg";
    const mime = (fileContent.type || "").toLowerCase().split(";")[0].trim();

    if (!ALLOWED_AUDIO_EXTS.has(ext) || (mime && !ALLOWED_AUDIO_MIMES.has(mime))) {
      return NextResponse.json(
        {
          error:
            "400 Bad Request: Format file tidak didukung. Hanya audio MP3, WAV, OGG, atau M4A yang diizinkan.",
        },
        { status: 400 }
      );
    }

    const headBuf = new Uint8Array(await fileContent.slice(0, 128).arrayBuffer());
    if (isDisallowedExecutableOrScript(headBuf)) {
      return NextResponse.json(
        {
          error:
            "400 Bad Request: Konten file ditolak karena terdeteksi sebagai script/HTML/executable.",
        },
        { status: 400 }
      );
    }

    // Validate JSON structure and sanitize displayName (max 50 chars) before forwarding
    let parsedRequest: Record<string, unknown>;
    try {
      parsedRequest = JSON.parse(requestJson) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "400 Bad Request: Field 'request' bukan JSON yang valid." },
        { status: 400 }
      );
    }

    parsedRequest.displayName = sanitizeRobloxAssetName(
      parsedRequest.displayName
    );

    const forwardForm = new FormData();
    forwardForm.append("request", JSON.stringify(parsedRequest));
    // Always use random UUID filename with validated extension
    const safeRandomFileName = `${crypto.randomUUID()}${ext}`;
    forwardForm.append("fileContent", fileContent, safeRandomFileName);

    const robloxRes = await fetch(ROBLOX_ASSETS_URL, {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
      },
      body: forwardForm,
    });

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
        (typeof responseJson.error === "string" && responseJson.error) ||
        responseText;

      const retryAfterHeader = robloxRes.headers.get("retry-after");
      let retryAfterMs: number | undefined;
      if (retryAfterHeader) {
        const seconds = Number(retryAfterHeader);
        if (Number.isFinite(seconds) && seconds > 0) {
          retryAfterMs = Math.round(seconds * 1000);
        }
      }

      return NextResponse.json(
        {
          error: mapHttpErrorMessage(robloxRes.status, detail),
          status: robloxRes.status,
          retryAfterMs,
          raw: responseJson,
        },
        {
          status: robloxRes.status,
          headers: retryAfterHeader
            ? { "Retry-After": retryAfterHeader }
            : undefined,
        }
      );
    }

    return NextResponse.json(responseJson, { status: robloxRes.status });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal proxy error";
    return NextResponse.json(
      { error: `500 Proxy Error: ${message}` },
      { status: 500 }
    );
  }
}
