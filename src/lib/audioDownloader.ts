import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import {
  getFfmpegLocation,
  getYtDlpPath,
  resolveCookiesPath,
} from "./ytdlp-server";
import { normalizeMediaUrl } from "./platform-utils";

const execFileAsync = promisify(execFile);

const MIN_VALID_AUDIO_BYTES = 10 * 1024; // 10 KB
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

async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit,
  timeoutMs = 5000
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function downloadStreamToFile(
  streamUrl: string,
  destPath: string,
  timeoutMs = 45000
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

async function execYtDlpDownload(args: string[], timeoutMs = 60000): Promise<void> {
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

async function tryLayer1YtDlp(
  target: string,
  outputDir: string,
  outputTemplate: string,
  errors: string[]
): Promise<boolean> {
  console.log(`[dl] Layer 1 (yt-dlp multi-client): ${target}`);
  const common = [
    "--force-ipv4",
    "--no-playlist",
    "--playlist-items",
    "1",
    "--geo-bypass",
    "--no-check-certificates",
    "--concurrent-fragments",
    "4",
    "--socket-timeout",
    "15",
    "--retries",
    "2",
    "--no-part",
    "--no-mtime",
    "--no-warnings",
  ];

  const strategies: string[][] = [
    [
      "--extractor-args",
      "youtube:player_client=tv,android_vr",
      "-f",
      "bestaudio[ext=m4a]/bestaudio",
    ],
    [
      "--extractor-args",
      "youtube:player_client=ios,mweb",
      "-f",
      "bestaudio",
      "--user-agent",
      BROWSER_USER_AGENT,
    ],
    [
      "--extractor-args",
      "youtube:player_client=android",
      "-f",
      "bestaudio",
      "--user-agent",
      BROWSER_USER_AGENT,
    ],
  ];

  for (const strat of strategies) {
    clearDirectoryFiles(outputDir);
    try {
      await execYtDlpDownload([...common, ...strat, "-o", outputTemplate, target]);
      if (validateDownloadedFile(outputDir)) {
        console.log("[dl] SUCCESS via Layer 1");
        return true;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const line =
        msg
          .split(/\r?\n/)
          .find((l) => l.includes("ERROR:"))
          ?.trim() || msg.slice(0, 140);
      errors.push(`Layer 1 (${strat[1]}): ${line}`);
    }
  }

  return false;
}

async function tryLayer2PipedInvidious(
  videoId: string,
  outputDir: string,
  errors: string[]
): Promise<boolean> {
  console.log(`[dl] Layer 2 (Piped/Invidious): ${videoId}`);

  // 2A. Try Piped instances
  for (const base of PIPED_INSTANCES) {
    const data = await fetchJsonWithTimeout<{
      audioStreams?: { url?: string; mimeType?: string; bitrate?: number }[];
    }>(`${base}/streams/${videoId}`, {
      headers: { "User-Agent": BROWSER_USER_AGENT },
    });

    const streams = (data?.audioStreams ?? [])
      .filter((s) => Boolean(s.url))
      .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));

    for (const stream of streams.slice(0, 2)) {
      if (!stream.url) continue;
      const ext = stream.mimeType?.includes("mp4") ? "m4a" : "webm";
      const dest = path.join(outputDir, `raw.${ext}`);
      clearDirectoryFiles(outputDir);
      if (await downloadStreamToFile(stream.url, dest)) {
        console.log(`[dl] SUCCESS via Layer 2 (Piped: ${base})`);
        return true;
      }
    }
  }

  // 2B. Try Invidious instances
  for (const base of INVIDIOUS_INSTANCES) {
    const data = await fetchJsonWithTimeout<{
      adaptiveFormats?: { url?: string; type?: string; bitrate?: string }[];
    }>(`${base}/api/v1/videos/${videoId}`, {
      headers: { "User-Agent": BROWSER_USER_AGENT },
    });

    const formats = (data?.adaptiveFormats ?? [])
      .filter((f) => Boolean(f.url) && f.type?.startsWith("audio/"))
      .sort((a, b) => Number(b.bitrate ?? 0) - Number(a.bitrate ?? 0));

    for (const fmt of formats.slice(0, 2)) {
      if (!fmt.url) continue;
      const ext = fmt.type?.includes("mp4") ? "m4a" : "webm";
      const dest = path.join(outputDir, `raw.${ext}`);
      clearDirectoryFiles(outputDir);
      if (await downloadStreamToFile(fmt.url, dest)) {
        console.log(`[dl] SUCCESS via Layer 2 (Invidious: ${base})`);
        return true;
      }
    }
  }

  errors.push("Layer 2 (Piped/Invidious): Semua instance gagal / tidak ada stream audio.");
  return false;
}

async function tryLayer3Cobalt(
  youtubeUrl: string,
  outputDir: string,
  errors: string[]
): Promise<boolean> {
  console.log(`[dl] Layer 3 (Cobalt): ${youtubeUrl}`);
  const envCobalt = process.env.COBALT_API_URL?.trim();
  const instances = envCobalt
    ? [envCobalt, ...PUBLIC_COBALT_INSTANCES]
    : PUBLIC_COBALT_INSTANCES;

  for (const base of instances) {
    const cleanBase = base.replace(/\/+$/, "");
    const resData = await fetchJsonWithTimeout<{
      status?: string;
      url?: string;
    }>(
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
      8000
    );

    if (resData?.url) {
      const dest = path.join(outputDir, "raw.mp3");
      clearDirectoryFiles(outputDir);
      if (await downloadStreamToFile(resData.url, dest)) {
        console.log(`[dl] SUCCESS via Layer 3 (Cobalt: ${cleanBase})`);
        return true;
      }
    }
  }

  errors.push("Layer 3 (Cobalt): Semua instance gagal / tidak mengembalikan URL.");
  return false;
}

async function resolveOEmbedTitleForSearch(youtubeUrl: string): Promise<string | null> {
  const data = await fetchJsonWithTimeout<{ title?: string }>(
    `https://www.youtube.com/oembed?url=${encodeURIComponent(youtubeUrl)}&format=json`,
    { headers: { "User-Agent": BROWSER_USER_AGENT } },
    4000
  );
  return data?.title?.trim() || null;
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

async function tryLayer4SoundCloudSearch(
  youtubeUrl: string,
  outputDir: string,
  outputTemplate: string,
  errors: string[],
  titleHint?: string
): Promise<boolean> {
  const originalTitle =
    titleHint?.trim() || (await resolveOEmbedTitleForSearch(youtubeUrl));
  if (!originalTitle) {
    errors.push("Layer 4 (Fallback): Judul lagu tidak tersedia.");
    return false;
  }

  const searchQuery = cleanTrackTitle(originalTitle) || originalTitle;
  console.log(
    `[dl] Layer 4 (Cleaned Search): "${searchQuery}" (original: "${originalTitle}")`
  );

  const searchAttempts: { label: string; args: string[]; target: string }[] = [
    {
      label: "scsearch1",
      target: `scsearch1:${searchQuery}`,
      args: [
        "--no-playlist",
        "--playlist-items",
        "1",
        "--geo-bypass",
        "--no-check-certificates",
        "--socket-timeout",
        "20",
        "--retries",
        "2",
        "-f",
        "bestaudio",
      ],
    },
    {
      label: "ytsearch1",
      target: `ytsearch1:${searchQuery}`,
      args: [
        "--force-ipv4",
        "--no-playlist",
        "--playlist-items",
        "1",
        "--extractor-args",
        "youtube:player_client=tv,android_vr",
        "--geo-bypass",
        "--no-check-certificates",
        "--socket-timeout",
        "15",
        "--retries",
        "2",
        "-f",
        "bestaudio[ext=m4a]/bestaudio",
      ],
    },
    {
      label: "scsearch3",
      target: `scsearch3:${searchQuery}`,
      args: [
        "--max-downloads",
        "1",
        "--match-filter",
        "duration >? 20 & duration <? 900",
        "--geo-bypass",
        "--no-check-certificates",
        "--socket-timeout",
        "20",
        "--retries",
        "2",
        "-f",
        "bestaudio",
      ],
    },
  ];

  // If cleaned query fails, retry automatically using full originalTitle
  if (originalTitle !== searchQuery) {
    searchAttempts.push(
      {
        label: "scsearch1:original",
        target: `scsearch1:${originalTitle}`,
        args: [
          "--no-playlist",
          "--playlist-items",
          "1",
          "--geo-bypass",
          "--no-check-certificates",
          "--socket-timeout",
          "20",
          "--retries",
          "2",
          "-f",
          "bestaudio",
        ],
      },
      {
        label: "scsearch3:original",
        target: `scsearch3:${originalTitle}`,
        args: [
          "--max-downloads",
          "1",
          "--match-filter",
          "duration >? 20 & duration <? 900",
          "--geo-bypass",
          "--no-check-certificates",
          "--socket-timeout",
          "20",
          "--retries",
          "2",
          "-f",
          "bestaudio",
        ],
      }
    );
  }

  for (const attempt of searchAttempts) {
    clearDirectoryFiles(outputDir);
    try {
      await execYtDlpDownload([
        ...attempt.args,
        "-o",
        outputTemplate,
        attempt.target,
      ]);
      if (validateDownloadedFile(outputDir)) {
        console.log(
          `[dl] SUCCESS via Layer 4 (${attempt.label}: "${attempt.target}")`
        );
        return true;
      }
      errors.push(`Layer 4 (${attempt.label}): File hasil kosong/terlalu kecil.`);
    } catch (err) {
      // yt-dlp exits non-zero when --max-downloads 1 stops the playlist after downloading 1 valid file
      if (validateDownloadedFile(outputDir)) {
        console.log(
          `[dl] SUCCESS via Layer 4 (${attempt.label}: "${attempt.target}")`
        );
        return true;
      }
      const msg = err instanceof Error ? err.message : String(err);
      const line =
        msg
          .split(/\r?\n/)
          .find((l) => l.includes("ERROR:"))
          ?.trim() || msg.slice(0, 140);
      errors.push(`Layer 4 (${attempt.label}): ${line}`);
    }
  }

  return false;
}

/**
 * 4-Layer Cookie-Free Audio Downloader:
 * Layer 1: yt-dlp multi-client rotation (IPv4 + tv/android_vr/ios/mweb/android)
 * Layer 2: Piped / Invidious public API stream extraction
 * Layer 3: Cobalt API audio extraction
 * Layer 4: Cleaned title -> scsearch1 -> ytsearch1 -> scsearch3 fallback
 */
export async function downloadAudioFourLayer(
  rawTarget: string,
  outputTemplate: string,
  titleHint?: string,
  onStatus?: (notice: string) => void
): Promise<void> {
  const outputDir = path.dirname(outputTemplate);
  fs.mkdirSync(outputDir, { recursive: true });

  const target = rawTarget.startsWith("ytsearch")
    ? rawTarget
    : normalizeMediaUrl(rawTarget);
  const videoId = extractYouTubeVideoId(target);
  const errors: string[] = [];

  // Layer 1: yt-dlp multi-client rotation (works for YouTube & all other platforms)
  if (await tryLayer1YtDlp(target, outputDir, outputTemplate, errors)) {
    return;
  }

  // Layers 2-4 apply to YouTube URLs
  if (videoId) {
    onStatus?.("Mengoptimalkan jalur...");
    if (await tryLayer2PipedInvidious(videoId, outputDir, errors)) {
      return;
    }

    onStatus?.("Mencoba sumber alternatif...");
    if (await tryLayer3Cobalt(target, outputDir, errors)) {
      return;
    }

    onStatus?.("Mencari sumber audio cadangan...");
    if (
      await tryLayer4SoundCloudSearch(
        target,
        outputDir,
        outputTemplate,
        errors,
        titleHint
      )
    ) {
      return;
    }
  }

  console.error("[dl] Semua layer gagal:", { url: rawTarget, errors });
  throw new Error(
    "Gagal mengunduh audio dari sumber saat ini. Silakan coba Retry."
  );
}
