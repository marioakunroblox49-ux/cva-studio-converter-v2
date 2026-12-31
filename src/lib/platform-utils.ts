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

export function parseLinkLines(raw: string): string[] {
  const seen = new Set<string>();
  const results: string[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        if (!seen.has(trimmed)) {
          seen.add(trimmed);
          results.push(trimmed);
        }
      }
    } catch {
      // ignore invalid URL lines
    }
  }

  return results;
}
