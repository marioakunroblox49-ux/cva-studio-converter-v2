import crypto from "node:crypto";
import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import {
  getFfmpegLocation,
  getYtDlpPath,
  resolveCookiesPath,
} from "./ytdlp-server";
import { normalizeMediaUrl } from "./platform-utils";
import {
  isSafePublicHttpUrl,
  validateExternalMediaUrl,
} from "./urlSecurity";

const execFileAsync = promisify(execFile);

const MIN_VALID_AUDIO_BYTES = 15 * 1024; // 15 KB
const SHORT_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SHORT_CACHE_DIR = path.join(os.tmpdir(), "cva_dl_cache");
const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://api.piped.private.coffee",
  "https://pipedapi.adminforge.de",
  "https://pipedapi.r4fo.com",
];

const INVIDIOUS_INSTANCES = [
  "https://inv.nadeko.net",
  "https://invidious.nerdvpn.de",
  "https://yewtu.be",
  "https://invidious.privacyredirect.com",
];

const PUBLIC_COBALT_INSTANCES = [
  "https://api.cobalt.tools",
  "https://cobalt-api.kwiatekmiki.com",
  "https://cobalt.api.timelessnesses.me",
];

const shortDownloadCache = new Map<
  string,
  { filePath: string; ext: string; expiresAt: number }
>();

let cachedAria2Available: boolean | null = null;

function hasAria2c(): boolean {
  if (cachedAria2Available !== null) return cachedAria2Available;
  try {
    execFileSync("aria2c", ["--version"], {
      stdio: "ignore",
      timeout: 3000,
      windowsHide: true,
    });
    cachedAria2Available = true;
  } catch {
    cachedAria2Available = false;
  }
  return cachedAria2Available;
}

export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host === "youtu.be" || host.endsWith(".youtu.be")) {
      const id = parsed.pathname.replace(/^\/+/, "").split("/")[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host.includes("youtube.com")) {
      const v = parsed.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (
        (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live") &&
        parts[1] &&
        /^[a-zA-Z0-9_-]{11}$/.test(parts[1])
      ) {
        return parts[1];
      }
    }
    return null;
  } catch {
    return null;
  }
}

function validateDownloadedFile(dir: string): string | null {
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isFile() && stat.size > MIN_VALID_AUDIO_BYTES) {
      return fullPath;
    }
    if (stat.isFile()) {
      try {
        fs.unlinkSync(fullPath);
      } catch {
        // ignore
      }
    }
  }
  return null;
}

function clearDirectoryFiles(dir: string): void {
  if (!fs.existsSync(dir)) return;
  for (const file of fs.readdirSync(dir)) {
    try {
      fs.unlinkSync(path.join(dir, file));
    } catch {
      // ignore
    }
  }
}

function tryRestoreFromShortCache(target: string, outputDir: string): boolean {
  const entry = shortDownloadCache.get(target);
  if (!entry) return false;
  if (entry.expiresAt <= Date.now() || !fs.existsSync(entry.filePath)) {
    shortDownloadCache.delete(target);
    try {
      if (fs.existsSync(entry.filePath)) fs.unlinkSync(entry.filePath);
    } catch {
      // ignore
    }
    return false;
  }

  try {
    const stat = fs.statSync(entry.filePath);
    if (stat.size <= MIN_VALID_AUDIO_BYTES) {
      shortDownloadCache.delete(target);
      return false;
    }
    clearDirectoryFiles(outputDir);
    const dest = path.join(outputDir, `raw${entry.ext || ".m4a"}`);
    fs.copyFileSync(entry.filePath, dest);
    return true;
  } catch {
    return false;
  }
}

function saveToShortCache(target: string, downloadedFile: string): void {
  try {
    fs.mkdirSync(SHORT_CACHE_DIR, { recursive: true });
    // Prune expired cache files opportunistically
    const now = Date.now();
    for (const [k, v] of shortDownloadCache.entries()) {
      if (v.expiresAt <= now) {
        shortDownloadCache.delete(k);
        try {
          if (fs.existsSync(v.filePath)) fs.unlinkSync(v.filePath);
        } catch {
          // ignore
        }
      }
    }

    const hash = crypto.createHash("sha1").update(target).digest("hex");
    const ext = path.extname(downloadedFile) || ".m4a";
    const cacheFile = path.join(SHORT_CACHE_DIR, `${hash}${ext}`);
    fs.copyFileSync(downloadedFile, cacheFile);
    shortDownloadCache.set(target, {
      filePath: cacheFile,
      ext,
      expiresAt: now + SHORT_CACHE_TTL_MS,
    });
  } catch {
    // non-fatal
  }
}

async function fetchJsonWithSignal<T>(
  url: string,
  init: RequestInit,
  signal: AbortSignal
): Promise<T | null> {
  try {
    const res = await fetch(url, { ...init, signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function downloadStreamToFile(
  streamUrl: string,
  destPath: string,
  timeoutMs = 30000
): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(streamUrl, {
      headers: { "User-Agent": BROWSER_USER_AGENT },
      redirect: "follow",
      signal: controller.signal,
    });
    if (!res.ok) return false;
    if (res.url && !isSafePublicHttpUrl(res.url)) {
      return false;
    }
    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength <= MIN_VALID_AUDIO_BYTES) {
      return false;
    }
    fs.writeFileSync(destPath, Buffer.from(arrayBuffer));
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function execYtDlpDownload(
  args: string[],
  timeoutMs = 12000
): Promise<void> {
  const resolved = await getYtDlpPath();
  const ffmpegLoc = getFfmpegLocation();
  const cookiesPath = resolveCookiesPath();

  const fullArgs = [
    ...resolved.prefixArgs,
    ...(ffmpegLoc ? ["--ffmpeg-location", ffmpegLoc] : []),
    ...(cookiesPath ? ["--cookies", cookiesPath] : []),
    ...args,
  ];

  await execFileAsync(resolved.command, fullArgs, {
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
  });
}

// Jalur A: yt-dlp Multi-Client Rotation (strict 12s timeout per client)
async function tryJalurAYtDlp(
  target: string,
  outputDir: string,
  outputTemplate: string,
  errors: string[]
): Promise<string | null> {
  const ariaArgs = hasAria2c()
    ? ["--downloader", "aria2c", "--downloader-args", "aria2c:-x 8 -s 8 -k 1M"]
    : [];

  const common = [
    "--force-ipv4",
    "--no-playlist",
    "--playlist-items",
    "1",
    "--geo-bypass",
    "--no-check-certificates",
    "--concurrent-fragments",
    "8",
    "--buffer-size",
    "16K",
    "--http-chunk-size",
    "10M",
    "--socket-timeout",
    "8",
    "--retries",
    "1",
    "--no-part",
    "--no-mtime",
    "--no-warnings",
    ...ariaArgs,
  ];

  const formatSelector =
    "bestaudio[ext=m4a][abr<=160]/bestaudio[abr<=160]/bestaudio[ext=webm]/bestaudio";

  const strategies: { label: string; args: string[] }[] = [
    {
      label: "tv_embedded,android_vr",
      args: [
        "--extractor-args",
        "youtube:player_client=tv_embedded,android_vr",
        "-f",
        formatSelector,
      ],
    },
    {
      label: "ios,mweb",
      args: [
        "--extractor-args",
        "youtube:player_client=ios,mweb",
        "-f",
        formatSelector,
        "--user-agent",
        BROWSER_USER_AGENT,
      ],
    },
    {
      label: "android",
      args: [
        "--extractor-args",
        "youtube:player_client=android",
        "-f",
        formatSelector,
        "--user-agent",
        BROWSER_USER_AGENT,
      ],
    },
  ];

  for (const strat of strategies) {
    clearDirectoryFiles(outputDir);
    try {
      await execYtDlpDownload(
        [...common, ...strat.args, "-o", outputTemplate, target],
        12000
      );
      const valid = validateDownloadedFile(outputDir);
      if (valid) {
        return valid;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const line =
        msg
          .split(/\r?\n/)
          .find((l) => l.includes("ERROR:"))
          ?.trim() || msg.slice(0, 140);
      errors.push(`Jalur A (${strat.label}): ${line}`);
    }
  }

  return null;
}

// Jalur B: Parallel Race across Piped, Invidious, and Cobalt (4s timeout)
async function tryJalurBRaceApis(
  videoId: string,
  youtubeUrl: string,
  outputDir: string,
  errors: string[]
): Promise<{ filePath: string; source: string } | null> {
  const raceController = new AbortController();
  const timer = setTimeout(() => raceController.abort(), 4000);

  type StreamCandidate = { streamUrl: string; ext: string; source: string };
  const candidates: Promise<StreamCandidate>[] = [];

  for (const base of PIPED_INSTANCES) {
    candidates.push(
      (async () => {
        const data = await fetchJsonWithSignal<{
          audioStreams?: { url?: string; mimeType?: string; bitrate?: number }[];
        }>(
          `${base}/streams/${videoId}`,
          { headers: { "User-Agent": BROWSER_USER_AGENT } },
          raceController.signal
        );
        const best = (data?.audioStreams ?? [])
          .filter((s) => Boolean(s.url))
          .sort((a, b) => (a.bitrate ?? 0) - (b.bitrate ?? 0))[0];
        if (!best?.url) throw new Error("No Piped stream");
        return {
          streamUrl: best.url,
          ext: best.mimeType?.includes("mp4") ? "m4a" : "webm",
          source: `Piped:${base}`,
        };
      })()
    );
  }

  for (const base of INVIDIOUS_INSTANCES) {
    candidates.push(
      (async () => {
        const data = await fetchJsonWithSignal<{
          adaptiveFormats?: { url?: string; type?: string; bitrate?: string }[];
        }>(
          `${base}/api/v1/videos/${videoId}`,
          { headers: { "User-Agent": BROWSER_USER_AGENT } },
          raceController.signal
        );
        const best = (data?.adaptiveFormats ?? [])
          .filter((f) => Boolean(f.url) && f.type?.startsWith("audio/"))
          .sort((a, b) => Number(a.bitrate ?? 0) - Number(b.bitrate ?? 0))[0];
        if (!best?.url) throw new Error("No Invidious stream");
        return {
          streamUrl: best.url,
          ext: best.type?.includes("mp4") ? "m4a" : "webm",
          source: `Invidious:${base}`,
        };
      })()
    );
  }

  const envCobalt = process.env.COBALT_API_URL?.trim();
  const cobaltList = envCobalt
    ? [envCobalt, ...PUBLIC_COBALT_INSTANCES]
    : PUBLIC_COBALT_INSTANCES;

  for (const base of cobaltList) {
    const cleanBase = base.replace(/\/+$/, "");
    candidates.push(
      (async () => {
        const data = await fetchJsonWithSignal<{ url?: string }>(
          cleanBase,
          {
            method: "POST",
            headers: {
              Accept: "application/json",
              "Content-Type": "application/json",
              "User-Agent": BROWSER_USER_AGENT,
            },
            body: JSON.stringify({
              url: youtubeUrl,
              downloadMode: "audio",
              audioFormat: "mp3",
            }),
          },
          raceController.signal
        );
        if (!data?.url) throw new Error("No Cobalt url");
        return {
          streamUrl: data.url,
          ext: "mp3",
          source: `Cobalt:${cleanBase}`,
        };
      })()
    );
  }

  try {
    const winner = await Promise.any(candidates);
    raceController.abort();
    const dest = path.join(outputDir, `raw.${winner.ext}`);
    clearDirectoryFiles(outputDir);
    if (await downloadStreamToFile(winner.streamUrl, dest)) {
      const valid = validateDownloadedFile(outputDir);
      if (valid) {
        return { filePath: valid, source: winner.source };
      }
    }
    errors.push(`Jalur B (${winner.source}): Stream download gagal atau < 15KB.`);
  } catch {
    errors.push("Jalur B (Piped/Invidious/Cobalt Race): Semua instance timeout/gagal (4s).");
  } finally {
    clearTimeout(timer);
  }

  return null;
}

async function resolveOEmbedTitleForSearch(
  youtubeUrl: string
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const data = await fetchJsonWithSignal<{ title?: string }>(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(youtubeUrl)}&format=json`,
      { headers: { "User-Agent": BROWSER_USER_AGENT } },
      controller.signal
    );
    return data?.title?.trim() || null;
  } finally {
    clearTimeout(timer);
  }
}

export function cleanTrackTitle(title: string): string {
  const beforePipe = title.split("|")[0] ?? title;
  return beforePipe
    .replace(
      /\([^)]*(?:official|video|lyric|lirik|audio|mv|hd|hq|4k|sub\s*indo|terjemah(?:an)?|visualizer|live|remix|cover|karaoke|instrumental)[^)]*\)/gi,
      ""
    )
    .replace(
      /\[[^\]]*(?:official|video|lyric|lirik|audio|mv|hd|hq|4k|sub\s*indo|terjemah(?:an)?|visualizer|live|remix|cover|karaoke|instrumental)[^\]]*\]/gi,
      ""
    )
    .replace(/[-–—_~]+/g, " ")
    .replace(/[^\p{L}\p{N}\s'&]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractArtistSongQuery(originalTitle: string): string | null {
  const beforePipe = (originalTitle.split("|")[0] ?? originalTitle).trim();
  const parts = beforePipe.split(/\s+[-–—]\s+/);
  if (parts.length < 2) return null;
  const artist = cleanTrackTitle(parts[0]);
  const song = cleanTrackTitle(parts.slice(1).join(" "));
  const combined = `${artist} ${song}`.replace(/\s+/g, " ").trim();
  return combined || null;
}

// Jalur C: Smart Multi-Query SoundCloud Fallback
async function tryJalurCSoundCloud(
  youtubeUrl: string,
  outputDir: string,
  outputTemplate: string,
  errors: string[],
  titleHint?: string
): Promise<{ filePath: string; label: string } | null> {
  const originalTitle =
    titleHint?.trim() || (await resolveOEmbedTitleForSearch(youtubeUrl));
  if (!originalTitle) {
    errors.push("Jalur C (SoundCloud): Judul lagu tidak tersedia.");
    return null;
  }

  const cleanQuery = cleanTrackTitle(originalTitle) || originalTitle;
  const artistSongQuery = extractArtistSongQuery(originalTitle);

  const queries: { label: string; target: string; isMulti: boolean }[] = [
    { label: "scsearch3:clean", target: `scsearch3:${cleanQuery}`, isMulti: true },
  ];

  if (artistSongQuery && artistSongQuery !== cleanQuery) {
    queries.push({
      label: "scsearch3:artist_song",
      target: `scsearch3:${artistSongQuery}`,
      isMulti: true,
    });
  }

  if (originalTitle !== cleanQuery) {
    queries.push({
      label: "scsearch1:original",
      target: `scsearch1:${originalTitle}`,
      isMulti: false,
    });
  }

  const baseArgs = [
    "--geo-bypass",
    "--no-check-certificates",
    "--concurrent-fragments",
    "8",
    "--buffer-size",
    "16K",
    "--socket-timeout",
    "8",
    "--retries",
    "1",
    "--no-part",
    "--no-mtime",
    "--no-warnings",
    "-f",
    "bestaudio",
  ];

  for (const q of queries) {
    clearDirectoryFiles(outputDir);
    const extraArgs = q.isMulti
      ? [
          "--max-downloads",
          "1",
          "--match-filter",
          "duration >? 20 & duration <? 900",
        ]
      : ["--no-playlist", "--playlist-items", "1"];

    try {
      await execYtDlpDownload(
        [...baseArgs, ...extraArgs, "-o", outputTemplate, q.target],
        20000
      );
      const valid = validateDownloadedFile(outputDir);
      if (valid) {
        return { filePath: valid, label: q.label };
      }
      errors.push(`Jalur C (${q.label}): File hasil kosong / <= 15KB.`);
    } catch (err) {
      const valid = validateDownloadedFile(outputDir);
      if (valid) {
        return { filePath: valid, label: q.label };
      }
      const msg = err instanceof Error ? err.message : String(err);
      const line =
        msg
          .split(/\r?\n/)
          .find((l) => l.includes("ERROR:"))
          ?.trim() || msg.slice(0, 140);
      errors.push(`Jalur C (${q.label}): ${line}`);
    }
  }

  return null;
}

/**
 * Extreme-Speed Cookie-Free Audio Downloader (Race Mode, Fail-Fast):
 * - Short /tmp cache (10m TTL) for repeated URLs
 * - Jalur A: yt-dlp multi-client rotation (12s strict timeout, aria2c if available)
 * - Jalur B: Parallel Race across Piped / Invidious / Cobalt (4s AbortController)
 * - Jalur C: Smart multi-query SoundCloud fallback (scsearch3 clean -> artist+song -> originalTitle)
 */
export async function downloadAudioFourLayer(
  rawTarget: string,
  outputTemplate: string,
  titleHint?: string,
  onStatus?: (notice: string) => void
): Promise<void> {
  const startedAt = performance.now();
  const outputDir = path.dirname(outputTemplate);
  fs.mkdirSync(outputDir, { recursive: true });

  const normalized = rawTarget.startsWith("ytsearch")
    ? rawTarget
    : normalizeMediaUrl(rawTarget);
  const target = normalized.startsWith("ytsearch")
    ? normalized
    : validateExternalMediaUrl(normalized);

  if (tryRestoreFromShortCache(target, outputDir)) {
    const elapsed = ((performance.now() - startedAt) / 1000).toFixed(1);
    console.log(`[dl] DONE in ${elapsed}s via Cache`);
    return;
  }

  const videoId = extractYouTubeVideoId(target);
  const errors: string[] = [];

  // Jalur A: yt-dlp multi-client rotation (12s timeout per client)
  const jalurAFile = await tryJalurAYtDlp(
    target,
    outputDir,
    outputTemplate,
    errors
  );
  if (jalurAFile) {
    saveToShortCache(target, jalurAFile);
    const elapsed = ((performance.now() - startedAt) / 1000).toFixed(1);
    console.log(`[dl] DONE in ${elapsed}s via Jalur A (yt-dlp)`);
    return;
  }

  if (videoId) {
    // Jalur B: Parallel Race across Piped / Invidious / Cobalt (4s timeout)
    onStatus?.("Mengoptimalkan jalur...");
    const jalurBRes = await tryJalurBRaceApis(
      videoId,
      target,
      outputDir,
      errors
    );
    if (jalurBRes) {
      saveToShortCache(target, jalurBRes.filePath);
      const elapsed = ((performance.now() - startedAt) / 1000).toFixed(1);
      console.log(
        `[dl] DONE in ${elapsed}s via Jalur B (${jalurBRes.source})`
      );
      return;
    }
  }

  if (videoId || target.startsWith("ytsearch") || Boolean(titleHint?.trim())) {
    // Jalur C: Smart Multi-Query SoundCloud Fallback
    onStatus?.("Mencari sumber audio cadangan...");
    const jalurCRes = await tryJalurCSoundCloud(
      target,
      outputDir,
      outputTemplate,
      errors,
      titleHint
    );
    if (jalurCRes) {
      saveToShortCache(target, jalurCRes.filePath);
      const elapsed = ((performance.now() - startedAt) / 1000).toFixed(1);
      console.log(
        `[dl] DONE in ${elapsed}s via Jalur C (${jalurCRes.label})`
      );
      return;
    }
  }

  console.error(
    `[dl-debug] URL=${rawTarget} | title=${titleHint ?? ""} | errors=${JSON.stringify(errors)}`
  );
  throw new Error(
    "Gagal mengunduh audio dari sumber saat ini. Silakan coba Retry."
  );
}
