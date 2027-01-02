import { NextRequest, NextResponse } from "next/server";
import {
  getDecryptedUserRobloxCredentials,
  getUserHistory,
  patchHistoryModeration,
  resolveEffectiveRobloxApiKey,
  resolveRequestUserId,
} from "@/lib/server-db";
import type { ModerationStatus } from "@/types/audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROBLOX_ASSET_BASE = "https://apis.roblox.com/assets/v1/assets";
const MAX_CONCURRENCY = 5;

interface RobloxAssetGetResponse {
  assetId?: string;
  state?: string;
  moderationResult?: {
    moderationState?: string;
    reason?: string;
  };
  message?: string;
}

function mapModeration(data: RobloxAssetGetResponse): {
  status: ModerationStatus;
  reason: string | null;
} {
  const modState = data.moderationResult?.moderationState?.toLowerCase();
  const reason = data.moderationResult?.reason?.trim() || null;

  if (modState === "approved") {
    return { status: "Approved", reason: null };
  }
  if (modState === "reviewing" || modState === "pending") {
    return { status: "Reviewing", reason: null };
  }
  if (
    modState === "rejected" ||
    modState === "moderated" ||
    modState === "archived"
  ) {
    return {
      status: "Moderated / Removed",
      reason: reason || "Audio dihapus atau ditolak oleh moderasi Roblox.",
    };
  }

  const assetState = data.state?.toLowerCase();
  if (assetState === "active") {
    return { status: "Approved", reason: null };
  }
  if (assetState === "archived") {
    return {
      status: "Moderated / Removed",
      reason: "Aset diarsipkan atau dihapus oleh moderasi Roblox.",
    };
  }

  return { status: "Unknown", reason: null };
}

async function checkSingleAsset(
  assetId: string,
  apiKey: string
): Promise<{ assetId: string; status: ModerationStatus; reason: string | null }> {
  const cleanId = assetId.replace(/^rbxassetid:\/\//i, "").trim();
  if (!cleanId) {
    return { assetId, status: "Unknown", reason: null };
  }

  try {
    const res = await fetch(
      `${ROBLOX_ASSET_BASE}/${encodeURIComponent(cleanId)}`,
      {
        method: "GET",
        headers: { "x-api-key": apiKey },
        cache: "no-store",
      }
    );

    if (res.status === 404) {
      return {
        assetId: cleanId,
        status: "Moderated / Removed",
        reason:
          "Aset tidak ditemukan atau telah dihapus oleh moderasi Roblox (404).",
      };
    }

    if (res.status === 401 || res.status === 403) {
      return {
        assetId: cleanId,
        status: "Unknown",
        reason: `HTTP ${res.status}: API Key tidak memiliki izin assets:read.`,
      };
    }

    if (!res.ok) {
      return {
        assetId: cleanId,
        status: "Unknown",
        reason: `HTTP ${res.status} saat memeriksa aset.`,
      };
    }

    const data = (await res.json()) as RobloxAssetGetResponse;
    const mapped = mapModeration(data);
    return {
      assetId: cleanId,
      status: mapped.status,
      reason: mapped.reason,
    };
  } catch (err) {
    return {
      assetId: cleanId,
      status: "Unknown",
      reason: err instanceof Error ? err.message : "Network error",
    };
  }
}

export async function POST(req: NextRequest) {
  try {
    // Strict Anti-IDOR: require verified HttpOnly session cookie
    const userId = resolveRequestUserId(req);
    if (!userId) {
      return NextResponse.json(
        { error: "401 Unauthorized: Sesi login tidak valid atau belum masuk." },
        { status: 401 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      assetIds?: string[];
      profileId?: string;
      apiKey?: string;
    };

    const storedCreds = getDecryptedUserRobloxCredentials(userId, body.profileId);
    const effectiveKey =
      storedCreds?.apiKey ||
      resolveEffectiveRobloxApiKey(
        req,
        req.headers.get("x-api-key") || body.apiKey,
        body.profileId
      );

    if (!effectiveKey) {
      return NextResponse.json(
        { error: "401 Unauthorized: API Key belum tersimpan di akun." },
        { status: 401 }
      );
    }

    const userHistory = getUserHistory(userId);
    const historyByAsset = new Map(userHistory.map((h) => [h.assetId, h]));

    const requestedIds = Array.isArray(body.assetIds)
      ? body.assetIds
      : userHistory.map((h) => h.assetId);

    const uniqueIds = Array.from(
      new Set(
        requestedIds
          .map((id) => String(id).replace(/^rbxassetid:\/\//i, "").trim())
          .filter(Boolean)
      )
    );

    const results: {
      assetId: string;
      status: ModerationStatus;
      reason: string | null;
      title: string;
      sourceUrl?: string;
    }[] = [];

    // Bounded worker pool (max 5 concurrent checks)
    let cursor = 0;
    const workerCount = Math.min(MAX_CONCURRENCY, Math.max(1, uniqueIds.length));
    const workers = Array.from({ length: workerCount }, async () => {
      while (cursor < uniqueIds.length) {
        const idx = cursor;
        cursor += 1;
        const id = uniqueIds[idx];
        const checked = await checkSingleAsset(id, effectiveKey);
        const histItem = historyByAsset.get(checked.assetId);
        results.push({
          ...checked,
          title: histItem?.title || `Asset ${checked.assetId}`,
          sourceUrl: histItem?.sourceUrl,
        });
      }
    });

    await Promise.all(workers);

    const updates: Record<
      string,
      { status: ModerationStatus; reason: string | null }
    > = {};
    for (const r of results) {
      updates[r.assetId] = { status: r.status, reason: r.reason };
    }

    const updatedHistory = patchHistoryModeration(userId, updates);

    const approved = updatedHistory
      .filter((h) => h.moderationStatus === "Approved")
      .map((h) => ({
        assetId: h.assetId,
        title: h.title,
        sourceUrl: h.sourceUrl,
      }));
    const rejected = updatedHistory
      .filter((h) => h.moderationStatus === "Moderated / Removed")
      .map((h) => ({
        assetId: h.assetId,
        title: h.title,
        sourceUrl: h.sourceUrl,
      }));
    const reviewing = updatedHistory
      .filter((h) => h.moderationStatus === "Reviewing")
      .map((h) => ({
        assetId: h.assetId,
        title: h.title,
        sourceUrl: h.sourceUrl,
      }));
    const unchecked = updatedHistory.filter(
      (h) => h.moderationStatus === "Unknown"
    ).length;

    return NextResponse.json({
      ok: true,
      results,
      counts: {
        approved: approved.length,
        reviewing: reviewing.length,
        rejected: rejected.length,
        unchecked,
      },
      approved,
      rejected,
      reviewing,
      items: updatedHistory,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal memeriksa status moderasi.",
      },
      { status: 500 }
    );
  }
}
