"use client";

import type { AudioTrackItem, RobloxSettings } from "@/types/audio";

export interface UploadTrackOptions {
  track: AudioTrackItem;
  settings: RobloxSettings;
  description: string;
  onStateChange: (
    patch: Partial<
      Pick<
        AudioTrackItem,
        | "uploadStatus"
        | "uploadProgress"
        | "uploadError"
        | "rateLimitNotice"
        | "operationId"
        | "assetId"
      >
    >
  ) => void;
}

const MAX_RETRIES = 3;
const MAX_POLL_DURATION_MS = 30000;
const BACKOFF_SCHEDULE_MS = [1500, 3000, 5000];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500 || status === 0;
}

function getGraduatedPollDelay(attempt: number): number {
  if (attempt === 1) return 500;
  if (attempt === 2 || attempt === 3) return 800;
  return 1200;
}

interface RobloxOperationResponse {
  path?: string;
  operationId?: string;
  done?: boolean;
  error?: { code?: number; message?: string };
  response?: {
    assetId?: string;
    path?: string;
  };
}

export async function uploadTrackToRoblox({
  track,
  settings,
  description,
  onStateChange,
}: UploadTrackOptions): Promise<string> {
  if (!track.outputBlob) {
    throw new Error("Audio belum selesai diproses.");
  }

  const creator =
    settings.ownerType === "group"
      ? { groupId: settings.groupId.trim() }
      : { userId: settings.userId.trim() };

  const requestPayload = {
    assetType: "Audio",
    displayName: track.title.trim() || track.originalName,
    description,
    creationContext: {
      creator,
    },
  };

  let lastError: Error | null = null;
  let operationId: string | null = null;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      onStateChange({
        uploadStatus: "uploading",
        uploadProgress: Math.min(45, attempt * 15),
        uploadError: null,
        rateLimitNotice: null,
      });

      const form = new FormData();
      form.append("request", JSON.stringify(requestPayload));
      const ext = track.appliedFormat === "OGG" ? "ogg" : "mp3";
      const fileName = track.outputFileName ?? `${track.title}.${ext}`;
      form.append("fileContent", track.outputBlob, fileName);

      const res = await fetch("/api/roblox/upload", {
        method: "POST",
        headers: {
          "x-api-key": settings.apiKey.trim(),
          ...(settings.activeProfileId
            ? { "x-profile-id": settings.activeProfileId }
            : {}),
        },
        body: form,
      });

      const data = (await res.json()) as RobloxOperationResponse & {
        error?: string | { message?: string };
        retryAfterMs?: number;
      };

      if (!res.ok) {
        const errMsg =
          typeof data.error === "string"
            ? data.error
            : data.error?.message || `HTTP ${res.status}`;

        if (isRetryableStatus(res.status) && attempt < MAX_RETRIES) {
          const retryAfterHeader = res.headers.get("retry-after");
          const headerMs =
            retryAfterHeader && Number.isFinite(Number(retryAfterHeader))
              ? Math.round(Number(retryAfterHeader) * 1000)
              : undefined;
          const backoffMs =
            data.retryAfterMs ??
            headerMs ??
            BACKOFF_SCHEDULE_MS[attempt - 1] ??
            5000;

          if (res.status === 429) {
            onStateChange({
              rateLimitNotice: `Rate-limited, retrying in ${(backoffMs / 1000).toFixed(1)}s...`,
            });
          }

          await sleep(backoffMs);
          continue;
        }
        throw new Error(errMsg);
      }

      const rawOp = data.path ?? data.operationId ?? null;
      if (!rawOp) {
        if (data.response?.assetId) {
          onStateChange({
            uploadStatus: "done",
            uploadProgress: 100,
            assetId: data.response.assetId,
            uploadError: null,
            rateLimitNotice: null,
          });
          return data.response.assetId;
        }
        throw new Error("Roblox tidak mengembalikan operationId.");
      }

      operationId = rawOp;
      onStateChange({
        uploadStatus: "polling",
        uploadProgress: 55,
        rateLimitNotice: null,
        operationId,
      });
      break;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error("Upload gagal.");
      if (attempt < MAX_RETRIES) {
        const backoffMs = BACKOFF_SCHEDULE_MS[attempt - 1] ?? 3000;
        await sleep(backoffMs);
      }
    }
  }

  if (!operationId) {
    const finalErr = lastError ?? new Error("Upload gagal setelah 3 percobaan.");
    onStateChange({
      uploadStatus: "error",
      uploadProgress: 0,
      rateLimitNotice: null,
      uploadError: finalErr.message,
    });
    throw finalErr;
  }

  // Fast Graduated Polling (500ms -> 800ms -> 800ms -> 1200ms... up to 30s)
  const pollStartedAt = performance.now();
  let pollAttempt = 0;

  while (performance.now() - pollStartedAt < MAX_POLL_DURATION_MS) {
    pollAttempt += 1;
    await sleep(getGraduatedPollDelay(pollAttempt));

    const pollRes = await fetch(
      `/api/roblox/operation?operationId=${encodeURIComponent(operationId)}`,
      {
        method: "GET",
        headers: {
          "x-api-key": settings.apiKey.trim(),
          ...(settings.activeProfileId
            ? { "x-profile-id": settings.activeProfileId }
            : {}),
        },
      }
    );

    const opData = (await pollRes.json()) as RobloxOperationResponse & {
      error?: string | { message?: string };
    };

    if (!pollRes.ok) {
      if (isRetryableStatus(pollRes.status)) {
        if (pollRes.status === 429) {
          onStateChange({
            rateLimitNotice: "Rate-limited during polling, retrying...",
          });
          await sleep(1500);
        }
        continue;
      }
      const errMsg =
        typeof opData.error === "string"
          ? opData.error
          : opData.error?.message || `HTTP ${pollRes.status}`;
      onStateChange({
        uploadStatus: "error",
        uploadProgress: 0,
        rateLimitNotice: null,
        uploadError: errMsg,
      });
      throw new Error(errMsg);
    }

    const elapsedRatio = Math.min(
      1,
      (performance.now() - pollStartedAt) / MAX_POLL_DURATION_MS
    );
    onStateChange({
      uploadProgress: Math.min(95, 55 + Math.round(elapsedRatio * 40)),
      rateLimitNotice: null,
    });

    if (opData.done) {
      if (opData.error && typeof opData.error === "object") {
        const msg =
          opData.error.message || "Roblox asset moderation/processing error.";
        onStateChange({
          uploadStatus: "error",
          uploadProgress: 0,
          rateLimitNotice: null,
          uploadError: msg,
        });
        throw new Error(msg);
      }

      const assetId = opData.response?.assetId;
      if (!assetId) {
        const msg = "Operasi selesai tetapi Asset ID tidak ditemukan.";
        onStateChange({
          uploadStatus: "error",
          uploadProgress: 0,
          rateLimitNotice: null,
          uploadError: msg,
        });
        throw new Error(msg);
      }

      onStateChange({
        uploadStatus: "done",
        uploadProgress: 100,
        assetId,
        rateLimitNotice: null,
        uploadError: null,
      });
      return assetId;
    }
  }

  const timeoutErr = "Timeout 30s saat menunggu verifikasi Asset ID dari Roblox.";
  onStateChange({
    uploadStatus: "error",
    uploadProgress: 0,
    rateLimitNotice: null,
    uploadError: timeoutErr,
  });
  throw new Error(timeoutErr);
}
