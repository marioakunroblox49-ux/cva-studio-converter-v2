import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/server-crypto";
import {
  addHistoryItem,
  deleteHistoryItem,
  getUserHistory,
  patchHistoryModeration,
} from "@/lib/server-db";
import type { ModerationStatus, UploadHistoryItem } from "@/types/audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sessionUserId = getSessionUserId(req);
  const queryUserId = req.nextUrl.searchParams.get("userId")?.trim();
  const userId = sessionUserId || queryUserId;
  if (!userId) {
    return NextResponse.json({ items: [] });
  }

  const items = getUserHistory(userId);
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      userId?: string;
      item?: UploadHistoryItem;
      title?: string;
      assetId?: string;
      sourceUrl?: string;
      status?: string;
      createdAt?: string;
    };

    const userId = getSessionUserId(req) || body?.userId?.trim();
    if (!userId) {
      return NextResponse.json(
        { error: "userId wajib diisi." },
        { status: 400 }
      );
    }

    const item: UploadHistoryItem = body.item ?? {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      title: body.title || "Audio Track",
      assetId: body.assetId || "",
      platform: "LOCAL",
      speed: 2.3,
      playbackSpeed: "0.4347",
      format: "OGG 256 kbps",
      targetOwner: "--",
      uploadedAt: body.createdAt || new Date().toISOString(),
      moderationStatus: "Unknown",
      moderationReason: null,
    };

    const items = addHistoryItem(userId, item);
    return NextResponse.json({ ok: true, items });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal menyimpan riwayat.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      userId?: string;
      updates?: Record<
        string,
        { status: ModerationStatus; reason: string | null }
      >;
    };

    const userId = getSessionUserId(req) || body?.userId?.trim();
    if (!userId || !body.updates) {
      return NextResponse.json(
        { error: "userId dan updates wajib diisi." },
        { status: 400 }
      );
    }

    const items = patchHistoryModeration(userId, body.updates);
    return NextResponse.json({ ok: true, items });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal memperbarui moderasi.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const userId =
    getSessionUserId(req) || req.nextUrl.searchParams.get("userId")?.trim();
  const id = req.nextUrl.searchParams.get("id")?.trim();

  if (!userId || !id) {
    return NextResponse.json(
      { error: "userId dan id wajib diisi." },
      { status: 400 }
    );
  }

  const items = deleteHistoryItem(userId, id);
  return NextResponse.json({ ok: true, items });
}
