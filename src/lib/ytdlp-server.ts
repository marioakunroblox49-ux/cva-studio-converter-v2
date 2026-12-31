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

/**
 * Resolves yt-dlp executable path or Python module fallback in order:
 * 1. process.env.YTDLP_PATH
 * 2. Local project binary (./bin/yt-dlp.exe or ./bin/yt-dlp)
 * 3. Global `yt-dlp` in system PATH
 * 4. Python fallback (`python -m yt_dlp` or `py -m yt_dlp`)
 * Auto-downloads into ./bin/ if none are found.
 */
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

  // Auto-download binary to ./bin/yt-dlp(.exe) if not installed anywhere
  await downloadYtDlpBinary(localBin);
  return { command: localBin, prefixArgs: [] };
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

export async function runYtDlp(
  args: string[],
  timeoutMs = 120000
): Promise<{ stdout: string; stderr: string }> {
  const resolved = await getYtDlpPath();
  const ffmpegLoc = getFfmpegLocation();
  const ffmpegArgs = ffmpegLoc ? ["--ffmpeg-location", ffmpegLoc] : [];
  const fullArgs = [...resolved.prefixArgs, ...ffmpegArgs, ...args];

  try {
    return await execFileAsync(resolved.command, fullArgs, {
      timeout: timeoutMs,
      maxBuffer: 24 * 1024 * 1024,
      windowsHide: true,
    });
  } catch (err: unknown) {
    const errorObj = err as { stderr?: string; message?: string; code?: string };
    const detail = errorObj.stderr?.trim() || errorObj.message || "yt-dlp gagal.";
    throw new Error(detail);
  }
}

export interface ExtractedTrackMeta {
  url: string;
  title: string;
  duration: number | null;
  platform: PlatformCode;
  downloadTarget: string;
}

export async function resolveSpotifyMetadata(
  url: string
): Promise<ExtractedTrackMeta[]> {
  try {
    const oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`;
    const res = await fetch(oembedUrl, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (res.ok) {
      const data = (await res.json()) as { title?: string };
      const title = data.title?.trim() || "Spotify Track";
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
  } catch {
    // fallback below
  }

  const pageRes = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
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

function isExplicitPlaylistUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host.includes("youtube.com") || host.includes("youtu.be")) {
      if (parsed.pathname.includes("/playlist")) return true;
      // Treat watch URLs with list=RD... or v= as single video unless /playlist
      return false;
    }
    return parsed.pathname.toLowerCase().includes("playlist");
  } catch {
    return false;
  }
}

export async function extractUrlMetadata(
  url: string
): Promise<ExtractedTrackMeta[]> {
  const platform = detectPlatform(url);

  if (platform === "SP") {
    return resolveSpotifyMetadata(url);
  }

  const playlistMode = isExplicitPlaylistUrl(url);
  const args = playlistMode
    ? ["--dump-json", "--flat-playlist", "--playlist-end", "15", "--no-warnings", url]
    : ["--dump-json", "--no-playlist", "--no-warnings", url];

  let stdout = "";
  try {
    ({ stdout } = await runYtDlp(args, 45000));
  } catch {
    // Retry with android,web player client fallback
    ({ stdout } = await runYtDlp(
      [...args, "--extractor-args", "youtube:player_client=android,web"],
      45000
    ));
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
      // skip non-JSON warning lines
    }
  }

  if (items.length === 0) {
    throw new Error("Tidak ada metadata audio yang berhasil diekstrak dari link.");
  }

  return items;
}

export async function downloadAudioWithRetry(
  target: string,
  outputTemplate: string
): Promise<void> {
  const fastArgs = [
    "-f",
    "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best",
    "--concurrent-fragments",
    "8",
    "--buffer-size",
    "16K",
    "--no-part",
    "--no-mtime",
    "--no-check-certificates",
    "--no-playlist",
    "--no-warnings",
    "-o",
    outputTemplate,
    target,
  ];

  const fallbackArgs = [
    "-f",
    "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best",
    "--concurrent-fragments",
    "8",
    "--buffer-size",
    "16K",
    "--no-part",
    "--no-mtime",
    "--no-check-certificates",
    "--no-playlist",
    "--no-warnings",
    "--extractor-args",
    "youtube:player_client=android,web",
    "-o",
    outputTemplate,
    target,
  ];

  let lastError: Error | null = null;
  const maxAttempts = 3; // initial attempt + up to 2 retries

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const args = attempt === 1 ? fastArgs : fallbackArgs;
      await runYtDlp(args, 120000);
      return;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error("Download audio gagal.");
    }
  }

  throw lastError ?? new Error("Download audio gagal setelah beberapa percobaan.");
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
