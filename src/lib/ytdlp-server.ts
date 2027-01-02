import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { detectPlatform } from "./platform-utils";
import type { PlatformCode } from "@/types/audio";

const execFileAsync = promisify(execFile);

export interface YtDlpCommand {
  command: string;
  prefixArgs: string[];
}

export interface ExtractedTrackMeta {
  url: string;
  title: string;
  duration: number | null;
  platform: PlatformCode;
  downloadTarget: string;
}

const METADATA_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const metadataCache = new Map<
  string,
  { items: ExtractedTrackMeta[]; expiresAt: number }
>();

const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function commandExistsInPath(cmd: string, checkArgs: string[]): boolean {
  try {
    execFileSync(cmd, checkArgs, {
      stdio: "ignore",
      timeout: 4000,
      windowsHide: true,
    });
    return true;
  } catch {
    return false;
  }
}

async function downloadYtDlpBinary(destPath: string): Promise<void> {
  const isWin = process.platform === "win32";
  const downloadUrl = isWin
    ? "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe"
    : "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp";

  const dir = path.dirname(destPath);
  fs.mkdirSync(dir, { recursive: true });

  const res = await fetch(downloadUrl, { redirect: "follow" });
  if (!res.ok) {
    throw new Error(`Gagal mengunduh binary yt-dlp (HTTP ${res.status}).`);
  }

  const arrayBuffer = await res.arrayBuffer();
  fs.writeFileSync(destPath, Buffer.from(arrayBuffer));
  if (!isWin) {
    fs.chmodSync(destPath, 0o755);
  }
}

export async function getYtDlpPath(): Promise<YtDlpCommand> {
  const envPath = process.env.YTDLP_PATH?.trim();
  if (envPath && fs.existsSync(envPath)) {
    return { command: envPath, prefixArgs: [] };
  }

  const isWin = process.platform === "win32";
  const localBin = path.join(
    process.cwd(),
    "bin",
    isWin ? "yt-dlp.exe" : "yt-dlp"
  );
  if (fs.existsSync(localBin)) {
    return { command: localBin, prefixArgs: [] };
  }

  const winGetBin = path.join(
    process.env.LOCALAPPDATA ?? "",
    "Microsoft",
    "WinGet",
    "Links",
    "yt-dlp.exe"
  );
  if (isWin && winGetBin && fs.existsSync(winGetBin)) {
    return { command: winGetBin, prefixArgs: [] };
  }

  if (commandExistsInPath("yt-dlp", ["--version"])) {
    return { command: "yt-dlp", prefixArgs: [] };
  }

  if (commandExistsInPath("python", ["-m", "yt_dlp", "--version"])) {
    return { command: "python", prefixArgs: ["-m", "yt_dlp"] };
  }

  if (isWin && commandExistsInPath("py", ["-m", "yt_dlp", "--version"])) {
    return { command: "py", prefixArgs: ["-m", "yt_dlp"] };
  }

  await downloadYtDlpBinary(localBin);
  return { command: localBin, prefixArgs: [] };
}

export function resolveCookiesPath(): string | null {
  const candidates = [
    process.env.YTDLP_COOKIES_PATH?.trim(),
    path.join(process.cwd(), "cookies.txt"),
    "/opt/cva-studio-converter-v2/cookies.txt",
    "/app/cookies.txt",
  ];

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function getFfmpegExecutable(): string {
  const envFfmpeg = process.env.FFMPEG_PATH?.trim();
  if (envFfmpeg && fs.existsSync(envFfmpeg)) {
    return envFfmpeg;
  }

  const isWin = process.platform === "win32";
  const localFfmpeg = path.join(
    process.cwd(),
    "bin",
    isWin ? "ffmpeg.exe" : "ffmpeg"
  );
  if (fs.existsSync(localFfmpeg)) {
    return localFfmpeg;
  }

  return "ffmpeg";
}

export function getFfmpegLocation(): string | null {
  const exe = getFfmpegExecutable();
  return exe !== "ffmpeg" ? exe : null;
}

const COMMON_YTDLP_SAFETY_ARGS = [
  "--no-check-certificates",
  "--geo-bypass",
  "--socket-timeout",
  "20",
  "--retries",
  "3",
  "--fragment-retries",
  "3",
  "--no-warnings",
];

export async function runYtDlp(
  args: string[],
  timeoutMs = 120000
): Promise<{ stdout: string; stderr: string }> {
  const resolved = await getYtDlpPath();
  const ffmpegLoc = getFfmpegLocation();
  const cookiesPath = resolveCookiesPath();

  const ffmpegArgs = ffmpegLoc ? ["--ffmpeg-location", ffmpegLoc] : [];
  const cookieArgs = cookiesPath ? ["--cookies", cookiesPath] : [];
  const fullArgs = [
    ...resolved.prefixArgs,
    ...ffmpegArgs,
    ...cookieArgs,
    ...COMMON_YTDLP_SAFETY_ARGS,
    ...args,
  ];

  try {
    return await execFileAsync(resolved.command, fullArgs, {
      timeout: timeoutMs,
      maxBuffer: 24 * 1024 * 1024,
      windowsHide: true,
    });
  } catch (err: unknown) {
    const errorObj = err as { stderr?: string; message?: string };
    const detail = errorObj.stderr?.trim() || errorObj.message || "yt-dlp gagal.";
    throw new Error(detail);
  }
}

async function fetchOEmbedTitle(
  oembedEndpoint: string,
  timeoutMs = 3000
): Promise<{ title: string; author?: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(oembedEndpoint, {
      headers: { "User-Agent": BROWSER_USER_AGENT },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      title?: string;
      author_name?: string;
    };
    const title = data.title?.trim();
    if (!title) return null;
    return { title, author: data.author_name?.trim() };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function isExplicitPlaylistUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host.includes("youtube.com") || host.includes("youtu.be")) {
      return parsed.pathname.includes("/playlist");
    }
    return parsed.pathname.toLowerCase().includes("playlist");
  } catch {
    return false;
  }
}

async function tryFastOEmbedMetadata(
  url: string,
  platform: PlatformCode
): Promise<ExtractedTrackMeta[] | null> {
  if (isExplicitPlaylistUrl(url)) return null;

  if (platform === "YT") {
    const data = await fetchOEmbedTitle(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`
    );
    if (data) {
      return [
        {
          url,
          title: data.title,
          duration: null,
          platform: "YT",
          downloadTarget: url,
        },
      ];
    }
  }

  if (platform === "SP") {
    const data = await fetchOEmbedTitle(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`
    );
    if (data) {
      return [
        {
          url,
          title: data.title,
          duration: null,
          platform: "SP",
          downloadTarget: `ytsearch1:${data.title} audio`,
        },
      ];
    }
  }

  if (platform === "SC") {
    const data = await fetchOEmbedTitle(
      `https://soundcloud.com/oembed?url=${encodeURIComponent(url)}&format=json`
    );
    if (data) {
      return [
        {
          url,
          title: data.title,
          duration: null,
          platform: "SC",
          downloadTarget: url,
        },
      ];
    }
  }

  if (platform === "TT") {
    const data = await fetchOEmbedTitle(
      `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`
    );
    if (data) {
      return [
        {
          url,
          title: data.title,
          duration: null,
          platform: "TT",
          downloadTarget: url,
        },
      ];
    }
  }

  return null;
}

export async function resolveSpotifyMetadata(
  url: string
): Promise<ExtractedTrackMeta[]> {
  const fast = await tryFastOEmbedMetadata(url, "SP");
  if (fast) return fast;

  const pageRes = await fetch(url, {
    headers: { "User-Agent": BROWSER_USER_AGENT },
  });
  const html = await pageRes.text();
  const match = html.match(/<title>([^<]+)<\/title>/i);
  const rawTitle = match?.[1]
    ?.replace(/\s*\|\s*Spotify.*$/i, "")
    .replace(/\s*-\s*song and lyrics by\s*/i, " - ")
    .trim();
  const title = rawTitle || "Spotify Track";

  return [
    {
      url,
      title,
      duration: null,
      platform: "SP",
      downloadTarget: `ytsearch1:${title} audio`,
    },
  ];
}

interface YtDlpJsonEntry {
  title?: string;
  fulltitle?: string;
  duration?: number;
  webpage_url?: string;
  url?: string;
  id?: string;
}

function formatFriendlyYtDlpError(rawMsg: string): string {
  const lower = rawMsg.toLowerCase();
  if (lower.includes("sign in to confirm") || lower.includes("not a bot")) {
    return "YouTube meminta verifikasi bot pada IP server. Tambahkan cookies.txt di server atau coba Retry.";
  }
  if (lower.includes("private video") || lower.includes("unavailable")) {
    return "Video bersifat private atau tidak tersedia.";
  }
  if (lower.includes("copyright") || lower.includes("blocked")) {
    return "Konten diblokir oleh kebijakan platform atau wilayah.";
  }
  return rawMsg.split("\n")[0].slice(0, 180) || "Gagal memproses link.";
}

export async function extractUrlMetadata(
  url: string
): Promise<ExtractedTrackMeta[]> {
  const cached = metadataCache.get(url);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }

  const platform = detectPlatform(url);

  // 1. Lightweight oEmbed first (fast, immune to bot checks)
  const oembedItems = await tryFastOEmbedMetadata(url, platform);
  if (oembedItems && oembedItems.length > 0) {
    metadataCache.set(url, {
      items: oembedItems,
      expiresAt: Date.now() + METADATA_CACHE_TTL_MS,
    });
    return oembedItems;
  }

  if (platform === "SP") {
    const spItems = await resolveSpotifyMetadata(url);
    metadataCache.set(url, {
      items: spItems,
      expiresAt: Date.now() + METADATA_CACHE_TTL_MS,
    });
    return spItems;
  }

  // 2. Fallback to yt-dlp metadata extraction
  const playlistMode = isExplicitPlaylistUrl(url);
  const baseArgs = playlistMode
    ? ["--dump-json", "--flat-playlist", "--playlist-end", "15", url]
    : ["--dump-json", "--no-playlist", "--skip-download", url];

  let stdout = "";
  try {
    ({ stdout } = await runYtDlp(
      [...baseArgs, "--extractor-args", "youtube:player_client=tv,web"],
      25000
    ));
  } catch {
    try {
      ({ stdout } = await runYtDlp(
        [
          ...baseArgs,
          "--extractor-args",
          "youtube:player_client=android",
          "--user-agent",
          BROWSER_USER_AGENT,
        ],
        25000
      ));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Metadata gagal.";
      throw new Error(formatFriendlyYtDlpError(msg));
    }
  }

  const lines = stdout
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items: ExtractedTrackMeta[] = [];

  for (const line of lines) {
    try {
      const entry = JSON.parse(line) as YtDlpJsonEntry;
      const entryUrl =
        entry.webpage_url ||
        (entry.url?.startsWith("http")
          ? entry.url
          : entry.id && platform === "YT"
            ? `https://www.youtube.com/watch?v=${entry.id}`
            : url);
      const title = (entry.fulltitle || entry.title || "Untitled Audio").trim();
      items.push({
        url: entryUrl,
        title,
        duration:
          typeof entry.duration === "number" && Number.isFinite(entry.duration)
            ? entry.duration
            : null,
        platform,
        downloadTarget: entryUrl,
      });
    } catch {
      // skip non-JSON lines
    }
  }

  if (items.length === 0) {
    throw new Error("Tidak ada metadata audio yang berhasil diekstrak dari link.");
  }

  metadataCache.set(url, {
    items,
    expiresAt: Date.now() + METADATA_CACHE_TTL_MS,
  });
  return items;
}

export async function downloadAudioWithRetry(
  target: string,
  outputTemplate: string
): Promise<void> {
  const commonDownloadArgs = [
    "-f",
    "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best",
    "--concurrent-fragments",
    "4",
    "--buffer-size",
    "16K",
    "--no-part",
    "--no-mtime",
    "--no-playlist",
  ];

  const clientStrategies: string[][] = [
    ["--extractor-args", "youtube:player_client=tv,web"],
    [
      "--extractor-args",
      "youtube:player_client=ios,android,web",
      "--user-agent",
      BROWSER_USER_AGENT,
    ],
    [
      "--extractor-args",
      "youtube:player_client=android",
      "--user-agent",
      BROWSER_USER_AGENT,
    ],
    [
      "--extractor-args",
      "youtube:player_client=web_embedded,tv_embedded",
      "--user-agent",
      BROWSER_USER_AGENT,
    ],
  ];

  let lastError: Error | null = null;

  for (const strategy of clientStrategies) {
    try {
      await runYtDlp(
        [...commonDownloadArgs, ...strategy, "-o", outputTemplate, target],
        120000
      );
      return;
    } catch (err) {
      lastError =
        err instanceof Error ? err : new Error("Download audio gagal.");
    }
  }

  throw new Error(
    formatFriendlyYtDlpError(lastError?.message || "Download audio gagal.")
  );
}

export async function convertAudioNative(params: {
  inputPath: string;
  outputPath: string;
  speed: number;
  format: "OGG" | "MP3";
  bitrate: 192 | 256;
  pitchMode: "classic" | "preserve";
}): Promise<void> {
  const { inputPath, outputPath, speed, format, bitrate, pitchMode } = params;
  const clamped = Math.min(3.0, Math.max(1.0, speed));
  const ffmpegBin = getFfmpegExecutable();

  let filter: string;
  if (pitchMode === "classic") {
    const targetRate = Math.round(44100 * clamped);
    filter = `aresample=44100,asetrate=${targetRate},aresample=44100`;
  } else if (clamped <= 2.0) {
    filter = `atempo=${clamped.toFixed(4)}`;
  } else {
    const secondStage = clamped / 2.0;
    filter = `atempo=2.0,atempo=${secondStage.toFixed(4)}`;
  }

  const codecArgs =
    format === "OGG"
      ? ["-c:a", "libvorbis", "-b:a", `${bitrate}k`, "-compression_level", "0"]
      : ["-c:a", "libmp3lame", "-b:a", `${bitrate}k`, "-q:a", "2"];

  const args = [
    "-threads",
    "0",
    "-i",
    inputPath,
    "-vn",
    "-sn",
    "-dn",
    "-af",
    filter,
    ...codecArgs,
    "-y",
    outputPath,
  ];

  await execFileAsync(ffmpegBin, args, {
    timeout: 120000,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
  });
}
