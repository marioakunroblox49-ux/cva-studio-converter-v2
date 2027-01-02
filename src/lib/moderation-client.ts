"use client";

import type { ModerationStatus } from "@/types/audio";

export interface ModerationResultMap {
  [assetId: string]: {
    status: ModerationStatus;
    reason: string | null;
  };
}

export async function checkRobloxModeration(
  assetIds: string[],
  apiKey: string
): Promise<ModerationResultMap> {
  const cleanIds = Array.from(
    new Set(
      assetIds
        .map((id) => id.replace(/^rbxassetid:\/\//i, "").trim())
        .filter(Boolean)
    )
  );

  if (cleanIds.length === 0) return {};

  const res = await fetch("/api/roblox/check-moderation", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey.trim(),
    },
    body: JSON.stringify({ assetIds: cleanIds }),
  });

  const data = (await res.json()) as {
    results?: { assetId: string; status: ModerationStatus; reason: string | null }[];
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }

  const map: ModerationResultMap = {};
  for (const item of data.results ?? []) {
    map[item.assetId] = {
      status: item.status,
      reason: item.reason,
    };
  }
  return map;
}
