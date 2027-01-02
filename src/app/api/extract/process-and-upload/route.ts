import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import {
  convertAudioNative,
  downloadAudioWithRetry,
  extractUrlMetadata,
} from "@/lib/ytdlp-server";
import { detectPlatform } from "@/lib/platform-utils";
import { isPlaceholderOrMaskedApiKey } from "@/lib/server-crypto";
import {
  addHistoryItem,
  getDecryptedUserRobloxCredentials,
  getUserById,
  resolveRequestUserId,
} from "@/lib/server-db";
import { isRawUrlOrEmpty, resolveTrackTitle } from "@/lib/titleResolver";
import { UrlSecurityError, validateExternalMediaUrl } from "@/lib/urlSecurity";
import type {
  OutputBitrate,
  OutputFormat,
  OwnerType,
  PitchMode,
} from "@/types/audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const ROBLOX_ASSETS_URL = "https://apis.roblox.com/assets/v1/assets";
const ROBLOX_OPERATIONS_BASE = "https://apis.roblox.com/assets/v1/operations";
const BACKOFF_MS = [1000, 2000];
const MAX_POLL_MS = 30000;

class AsyncSemaphore {
  private active = 0;
  private queue: (() => void)[] = [];

  constructor(private readonly maxConcurrency: number) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.maxConcurrency) {
      await new Promise<void>((resolve) => {
        this.queue.push(resolve);
      });
    }
    this.active += 1;
    try {
      return await fn();
    } finally {
      this.active -= 1;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

// Pool 3: FFmpeg conversion concurrency (2)
const ffmpegSemaphore = new AsyncSemaphore(2);
// Pool 4: Roblox Open Cloud upload concurrency (3)
const robloxUploadSemaphore = new AsyncSemaphore(3);

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function sanitizeRobloxAssetName(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 50)
    .trim();
  return cleaned || "CVA Audio Track";
}

function getFastPollDelay(attempt: number): number {
  if (attempt === 1) return 400;
  if (attempt === 2) return 700;
  return 1000;
}

interface ProcessAndUploadBody {
  url: string;
  downloadTarget?: string;
  title?: string;
  duration?: number | null;
  skipMetadata?: boolean;
  speed?: number;
  format?: OutputFormat;
  bitrate?: OutputBitrate;
  pitchMode?: PitchMode;
  description?: string;
  autoUpload?: boolean;
  apiKey?: string;
  profileId?: string | null;
  userId?: string;
  ownerType?: OwnerType;
  ownerId?: string;
}

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
          );
        } catch {
          // stream closed
        }
      };

      const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const tempDir = path.join(os.tmpdir(), `cva_pipe_${uid}`);

      try {
        const body = (await req.json()) as ProcessAndUploadBody;
        const rawUrl = body?.url?.trim();
        if (!rawUrl) {
          send({ status: "error", error: "URL wajib diisi." });
          controller.close();
          return;
        }
        const url = validateExternalMediaUrl(rawUrl);

        const speed = Number(body.speed) || 2.3;
        const format: OutputFormat = body.format === "MP3" ? "MP3" : "OGG";
        const bitrate: OutputBitrate = body.bitrate === 192 ? 192 : 256;
        const pitchMode: PitchMode =
          body.pitchMode === "preserve" ? "preserve" : "classic";
        const autoUpload = body.autoUpload !== false;

        let resolvedTitle = isRawUrlOrEmpty(body.title)
          ? ""
          : body.title!.trim();
        let resolvedDuration = body.duration ?? null;
        let downloadTarget = body.downloadTarget?.trim() || url;

        // 1. Metadata (if not already fetched or if title is still a raw URL)
        if (!body.skipMetadata || isRawUrlOrEmpty(resolvedTitle)) {
          send({ status: "extracting", progress: 12 });
          const items = await extractUrlMetadata(url);
          if (items.length === 0) {
            throw new Error("Metadata tidak ditemukan.");
          }
          resolvedTitle = items[0].title;
          resolvedDuration = items[0].duration;
          downloadTarget = items[0].downloadTarget || items[0].url;
          send({
            status: "metadata",
            title: resolvedTitle,
            duration: resolvedDuration,
            downloadTarget,
            progress: 22,
          });
        }

        // 2. Fast yt-dlp Download
        send({
          status: "downloading",
          title: resolvedTitle,
          progress: 35,
        });

        fs.mkdirSync(tempDir, { recursive: true });
        const rawTemplate = path.join(tempDir, "raw.%(ext)s");
        await downloadAudioWithRetry(
          downloadTarget,
          rawTemplate,
          resolvedTitle,
          (notice) => {
            send({
              status: "downloading",
              title: resolvedTitle,
              rateLimitNotice: notice,
              progress: 42,
            });
          }
        );

        const downloadedFiles = fs.readdirSync(tempDir);
        if (downloadedFiles.length === 0) {
          throw new Error("File audio hasil unduhan tidak ditemukan.");
        }
        const inputPath = path.join(tempDir, downloadedFiles[0]);

        // 3. Native Multi-threaded FFmpeg Conversion (Pool 3: max 2 concurrent)
        send({
          status: "converting",
          title: resolvedTitle,
          rateLimitNotice: null,
          progress: 58,
        });

        const outExt = format === "OGG" ? "ogg" : "mp3";
        const outputPath = path.join(tempDir, `converted.${outExt}`);
        await ffmpegSemaphore.run(() =>
          convertAudioNative({
            inputPath,
            outputPath,
            speed,
            format,
            bitrate,
            pitchMode,
          })
        );

        // Remove raw input file immediately to free tmp disk space
        try {
          fs.unlinkSync(inputPath);
        } catch {
          // ignore
        }

        // Final safeguard: never finish or upload to Roblox with an empty or raw URL title
        if (isRawUrlOrEmpty(resolvedTitle)) {
          resolvedTitle = await resolveTrackTitle(url);
        }

        if (!autoUpload) {
          send({
            status: "done",
            title: resolvedTitle,
            duration: resolvedDuration,
            progress: 100,
          });
          controller.close();
          return;
        }

        // 4. Direct Server-Side Upload to Roblox Open Cloud
        // Strict Anti-IDOR: only use verified HttpOnly session cookie userId
        const sessionUserId = resolveRequestUserId(req);
        const storedCreds = sessionUserId
          ? getDecryptedUserRobloxCredentials(sessionUserId, body.profileId)
          : null;

        const apiKey =
          body.apiKey && !isPlaceholderOrMaskedApiKey(body.apiKey)
            ? body.apiKey.trim()
            : (storedCreds?.apiKey ?? "");
        const ownerId =
          body.ownerId?.trim() || storedCreds?.ownerId?.trim() || "";
        const ownerType: OwnerType =
          (body.ownerType ?? storedCreds?.ownerType) === "group"
            ? "group"
            : "user";

        if (!apiKey || !ownerId) {
          throw new Error(
            "API Key atau User/Group ID belum diatur di Pengaturan API."
          );
        }

        const recordServerHistory = (finalAssetId: string) => {
          if (!sessionUserId) return;
          const userProf = getUserById(sessionUserId);
          const pbSpeed = (Math.floor((1 / speed) * 10000) / 10000).toFixed(4);
          const profLabel = storedCreds?.profileLabel || "Default Profile";
          const tName = storedCreds?.ownerName || profLabel || ownerId;
          addHistoryItem(sessionUserId, {
            id: `srv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            title: resolvedTitle,
            assetId: finalAssetId,
            sourceUrl: url,
            platform: detectPlatform(url),
            speed,
            playbackSpeed: pbSpeed,
            format: `${format} ${bitrate} kbps`,
            targetOwner: `${profLabel} (${ownerType === "group" ? "Group" : "User"}: ${ownerId})`,
            targetType: ownerType,
            targetId: ownerId,
            targetName: tName,
            apiProfileLabel: profLabel,
            uploadedBy: userProf?.username || "Account Session",
            uploadedAt: new Date().toISOString(),
            moderationStatus: "Unknown",
            moderationReason: null,
          });
        };

        send({
          status: "uploading",
          title: resolvedTitle,
          progress: 78,
        });

        const outputBuffer = fs.readFileSync(outputPath);
        const mimeType = format === "OGG" ? "audio/ogg" : "audio/mpeg";
        const safeDisplayName = sanitizeRobloxAssetName(resolvedTitle);
        const description =
          body.description?.trim() ||
          `Converted via CVA STUDIO CONVERTER V2 | Speed ${speed}x (PlaybackSpeed=${(Math.floor((1 / speed) * 10000) / 10000).toFixed(4)}) | ${format} ${bitrate} kbps`;

        const creator =
          ownerType === "group" ? { groupId: ownerId } : { userId: ownerId };
        const requestJson = JSON.stringify({
          assetType: "Audio",
          displayName: safeDisplayName,
          description,
          creationContext: { creator },
        });

        let lastUploadErr = "Upload gagal.";

        const uploadOutcome = await robloxUploadSemaphore.run<{
          immediateAssetId: string | null;
          operationId: string | null;
        }>(async () => {
          for (let attempt = 1; attempt <= 3; attempt++) {
            try {
              const form = new FormData();
              form.append("request", requestJson);
              form.append(
                "fileContent",
                new Blob([new Uint8Array(outputBuffer)], { type: mimeType }),
                `audio.${outExt}`
              );

              const uploadRes = await fetch(ROBLOX_ASSETS_URL, {
                method: "POST",
                headers: { "x-api-key": apiKey },
                body: form,
              });

              const uploadText = await uploadRes.text();
              let uploadJson: {
                path?: string;
                operationId?: string;
                message?: string;
                error?: string;
                response?: { assetId?: string };
              } = {};
              try {
                uploadJson = uploadText ? JSON.parse(uploadText) : {};
              } catch {
                uploadJson = { message: uploadText };
              }

              if (!uploadRes.ok) {
                const detail =
                  uploadJson.message || uploadJson.error || uploadText;
                lastUploadErr = `${uploadRes.status} Error: ${detail}`;

                if (
                  (uploadRes.status === 429 || uploadRes.status >= 500) &&
                  attempt < 3
                ) {
                  const retryAfter = uploadRes.headers.get("retry-after");
                  const headerMs =
                    retryAfter && Number.isFinite(Number(retryAfter))
                      ? Math.round(Number(retryAfter) * 1000)
                      : undefined;
                  const backoffMs = headerMs ?? BACKOFF_MS[attempt - 1] ?? 2000;
                  send({
                    status: "uploading",
                    rateLimitNotice:
                      uploadRes.status === 429
                        ? `Rate-limited, retrying in ${(backoffMs / 1000).toFixed(1)}s...`
                        : `Mencoba upload ulang (${attempt}/3)...`,
                    progress: 80,
                  });
                  await sleep(backoffMs);
                  continue;
                }
                throw new Error(lastUploadErr);
              }

              if (uploadJson.response?.assetId) {
                return {
                  immediateAssetId: uploadJson.response.assetId,
                  operationId: null,
                };
              }

              const opId = uploadJson.path ?? uploadJson.operationId ?? null;
              if (!opId) {
                throw new Error("Roblox tidak mengembalikan operationId.");
              }
              return { immediateAssetId: null, operationId: opId };
            } catch (err) {
              const msg = err instanceof Error ? err.message : "Upload gagal.";
              lastUploadErr = msg;
              const isNonRetryable =
                msg.includes("400") ||
                msg.includes("401") ||
                msg.includes("403");
              if (!isNonRetryable && attempt < 3) {
                const backoffMs = BACKOFF_MS[attempt - 1] ?? 2000;
                send({
                  status: "uploading",
                  rateLimitNotice: `Koneksi upload diulang dalam ${(backoffMs / 1000).toFixed(0)}s...`,
                  progress: 80,
                });
                await sleep(backoffMs);
                continue;
              }
              throw err;
            }
          }
          return { immediateAssetId: null, operationId: null };
        });

        if (uploadOutcome.immediateAssetId) {
          recordServerHistory(uploadOutcome.immediateAssetId);
          send({
            status: "done",
            title: resolvedTitle,
            duration: resolvedDuration,
            assetId: uploadOutcome.immediateAssetId,
            progress: 100,
          });
          controller.close();
          return;
        }

        if (!uploadOutcome.operationId) {
          throw new Error(lastUploadErr);
        }

        // 5. Fast Graduated Polling (400ms -> 700ms -> 1000ms)
        const cleanOpId = uploadOutcome.operationId.replace(/^operations\//, "");
        const pollStartedAt = performance.now();
        let pollAttempt = 0;

        send({
          status: "uploading",
          progress: 85,
          rateLimitNotice: null,
        });

        while (performance.now() - pollStartedAt < MAX_POLL_MS) {
          pollAttempt += 1;
          await sleep(getFastPollDelay(pollAttempt));

          const pollRes = await fetch(
            `${ROBLOX_OPERATIONS_BASE}/${encodeURIComponent(cleanOpId)}`,
            {
              method: "GET",
              headers: { "x-api-key": apiKey },
            }
          );

          if (!pollRes.ok) {
            if (pollRes.status === 429 || pollRes.status >= 500) {
              if (pollRes.status === 429) {
                send({
                  status: "uploading",
                  rateLimitNotice: "Rate-limited during polling, retrying...",
                });
                await sleep(1200);
              }
              continue;
            }
            const errTxt = await pollRes.text();
            throw new Error(`Polling error ${pollRes.status}: ${errTxt}`);
          }

          const opJson = (await pollRes.json()) as {
            done?: boolean;
            error?: { message?: string };
            response?: { assetId?: string };
          };

          const ratio = Math.min(
            1,
            (performance.now() - pollStartedAt) / MAX_POLL_MS
          );
          send({
            status: "uploading",
            progress: Math.min(97, 85 + Math.round(ratio * 12)),
            rateLimitNotice: null,
          });

          if (opJson.done) {
            if (opJson.error) {
              throw new Error(
                opJson.error.message || "Roblox asset processing error."
              );
            }
            const assetId = opJson.response?.assetId;
            if (!assetId) {
              throw new Error("Operasi selesai tetapi Asset ID kosong.");
            }
            recordServerHistory(assetId);
            send({
              status: "done",
              title: resolvedTitle,
              duration: resolvedDuration,
              assetId,
              progress: 100,
              rateLimitNotice: null,
            });
            controller.close();
            return;
          }
        }

        throw new Error("Timeout 30s menunggu Asset ID dari Roblox.");
      } catch (err) {
        const errorMsg =
          err instanceof UrlSecurityError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Pipeline gagal diproses.";
        send({
          status: "error",
          progress: 0,
          error: errorMsg,
        });
      } finally {
        try {
          fs.rmSync(tempDir, { recursive: true, force: true });
        } catch {
          // ignore cleanup errors
        }
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
