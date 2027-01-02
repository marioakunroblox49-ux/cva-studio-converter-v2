import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/server-crypto";
import {
  addHistoryItem,
  deleteHistoryItem,
  getUserById,
  getUserHistory,
  patchHistoryModeration,
} from "@/lib/server-db";
import type { ModerationStatus, UploadHistoryItem } from "@/types/audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function requireSessionUserId(req: NextRequest): string | null {
  const uid = getSessionUserId(req);
  if (!uid || !getUserById(uid)) return null;
  return uid;
}

export async function GET(req: NextRequest) {
  const userId = requireSessionUserId(req);
  if (!userId) {
    return NextResponse.json(
      { error: "401 Unauthorized: Sesi login tidak valid atau belum masuk." },
      { status: 401 }
    );
  }

  const items = getUserHistory(userId);
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  try {
    const userId = requireSessionUserId(req);
    if (!userId) {
      return NextResponse.json(
        { error: "401 Unauthorized: Sesi login tidak valid atau belum masuk." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      item?: UploadHistoryItem;
      title?: string;
      assetId?: string;
      sourceUrl?: string;
      status?: string;
      createdAt?: string;
    };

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
    const userId = requireSessionUserId(req);
    if (!userId) {
      return NextResponse.json(
        { error: "401 Unauthorized: Sesi login tidak valid atau belum masuk." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      updates?: Record<
        string,
        { status: ModerationStatus; reason: string | null }
      >;
    };

    if (!body.updates) {
      return NextResponse.json(
        { error: "updates wajib diisi." },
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
  const userId = requireSessionUserId(req);
  if (!userId) {
    return NextResponse.json(
      { error: "401 Unauthorized: Sesi login tidak valid atau belum masuk." },
      { status: 401 }
    );
  }

  const id = req.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json(
      { error: "id wajib diisi." },
      { status: 400 }
    );
  }

  const items = deleteHistoryItem(userId, id);
  return NextResponse.json({ ok: true, items });
}
