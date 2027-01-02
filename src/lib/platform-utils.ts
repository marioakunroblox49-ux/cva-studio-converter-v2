import type { PlatformCode } from "@/types/audio";

export function detectPlatform(url: string): PlatformCode {
  const lower = url.toLowerCase();
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) return "YT";
  if (lower.includes("open.spotify.com") || lower.includes("spotify.com")) return "SP";
  if (lower.includes("soundcloud.com")) return "SC";
  if (lower.includes("instagram.com")) return "IG";
  if (lower.includes("tiktok.com")) return "TT";
  if (lower.includes("facebook.com") || lower.includes("fb.watch")) return "FB";
  if (lower.includes("twitter.com") || lower.includes("x.com")) return "X";
  return "WEB";
}

/**
 * Normalizes media URLs so 1 pasted link always maps to 1 track:
 * - youtube.com/watch?v=ID&list=... -> https://www.youtube.com/watch?v=ID
 * - youtube.com/playlist?list=RD<VIDEO_ID>&playnext=1 -> https://www.youtube.com/watch?v=<VIDEO_ID>
 * - youtu.be/ID?list=... -> https://www.youtube.com/watch?v=ID
 */
export function normalizeMediaUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();

    if (host === "youtu.be" || host.endsWith(".youtu.be")) {
      const videoId = parsed.pathname.replace(/^\/+/, "").split("/")[0];
      if (videoId) {
        return `https://www.youtube.com/watch?v=${videoId}`;
      }
    }

    if (host.includes("youtube.com")) {
      const vParam = parsed.searchParams.get("v");
      if (parsed.pathname === "/watch" && vParam) {
        return `https://www.youtube.com/watch?v=${vParam}`;
      }

      const listParam = parsed.searchParams.get("list");
      if (
        parsed.pathname.includes("/playlist") &&
        listParam &&
        listParam.startsWith("RD") &&
        listParam.length > 2
      ) {
        // Extract video ID after RD prefix (e.g. RD<11-char-id> or RDMM...)
        const afterRd = listParam.slice(2);
        const videoId = afterRd.slice(0, 11);
        if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
          return `https://www.youtube.com/watch?v=${videoId}`;
        }
      }

      // Strip playlist noise params if present on other YouTube URLs
      parsed.searchParams.delete("list");
      parsed.searchParams.delete("index");
      parsed.searchParams.delete("playnext");
      parsed.searchParams.delete("start_radio");
      return parsed.toString();
    }

    return trimmed;
  } catch {
    return trimmed;
  }
}

export function parseLinkLines(raw: string): string[] {
  const seen = new Set<string>();
  const results: string[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        const normalized = normalizeMediaUrl(trimmed);
        if (!seen.has(normalized)) {
          seen.add(normalized);
          results.push(normalized);
        }
      }
    } catch {
      // ignore invalid URL lines
    }
  }

  return results;
}
