import { NextRequest, NextResponse } from "next/server";
import { resolveEffectiveRobloxApiKey } from "@/lib/server-db";
import type { ModerationStatus } from "@/types/audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROBLOX_ASSET_BASE = "https://apis.roblox.com/assets/v1/assets";

export interface ModerationCheckItemResult {
  assetId: string;
  status: ModerationStatus;
  reason: string | null;
}

interface RobloxAssetGetResponse {
  assetId?: string;
  state?: string;
  moderationResult?: {
    moderationState?: string;
    reason?: string;
  };
  message?: string;
}

function mapModeration(
  data: RobloxAssetGetResponse
): { status: ModerationStatus; reason: string | null } {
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
): Promise<ModerationCheckItemResult> {
  const cleanId = assetId.replace(/^rbxassetid:\/\//i, "").trim();
  if (!cleanId) {
    return { assetId, status: "Unknown", reason: null };
  }

  try {
    const res = await fetch(
      `${ROBLOX_ASSET_BASE}/${encodeURIComponent(cleanId)}`,
      {
        method: "GET",
        headers: {
          "x-api-key": apiKey,
        },
        cache: "no-store",
      }
    );

    if (res.status === 404) {
      return {
        assetId: cleanId,
        status: "Moderated / Removed",
        reason: "Aset tidak ditemukan atau telah dihapus oleh moderasi Roblox (404).",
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
    const headerKey = req.headers.get("x-api-key")?.trim();
    const body = (await req.json()) as {
      assetIds?: string[];
      apiKey?: string;
      profileId?: string;
    };

    const effectiveKey = resolveEffectiveRobloxApiKey(
      req,
      headerKey || body?.apiKey,
      body?.profileId
    );
    if (!effectiveKey) {
      return NextResponse.json(
        { error: "401 Unauthorized: API Key wajib diisi untuk cek moderasi." },
        { status: 401 }
      );
    }

    const assetIds = Array.isArray(body?.assetIds) ? body.assetIds : [];
    const uniqueIds = Array.from(
      new Set(
        assetIds
          .map((id) => String(id).replace(/^rbxassetid:\/\//i, "").trim())
          .filter(Boolean)
      )
    );

    const results: ModerationCheckItemResult[] = [];
    for (const id of uniqueIds) {
      results.push(await checkSingleAsset(id, effectiveKey));
    }

    return NextResponse.json({ results });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memeriksa status moderasi.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
