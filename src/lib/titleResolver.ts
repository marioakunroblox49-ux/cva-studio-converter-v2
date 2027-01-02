import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { detectPlatform, normalizeMediaUrl } from "./platform-utils";
import {
  getFfmpegLocation,
  getYtDlpPath,
  resolveCookiesPath,
} from "./ytdlp-server";
import { isSafePublicHttpUrl, validateExternalMediaUrl } from "./urlSecurity";
import type { PlatformCode } from "@/types/audio";

const execFileAsync = promisify(execFile);

const TITLE_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const METHOD_TIMEOUT_MS = 3000; // strict 3s per method
const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const CRAWLER_USER_AGENT =
  "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";

const titleCache = new Map<string, { title: string; expiresAt: number }>();

export function isRawUrlOrEmpty(value?: string | null): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^https?:\/\//i.test(trimmed);
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    });
}

function sanitizeResolvedTitle(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const decoded = decodeHtmlEntities(raw)
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!decoded || isRawUrlOrEmpty(decoded)) return null;

  // Reject generic empty platform placeholders
  const lower = decoded.toLowerCase();
  if (
    lower === "youtube" ||
    lower === "- youtube" ||
    lower === "spotify" ||
    /^spotify\s*[-–—]\s*web\s*player$/i.test(decoded) ||
    lower === "instagram" ||
    lower === "login • instagram" ||
    lower === "tiktok" ||
    lower === "tiktok - make your day" ||
    lower === "soundcloud"
  ) {
    return null;
  }

  return decoded;
}

async function fetchTextWithTimeout(
  targetUrl: string,
  timeoutMs = METHOD_TIMEOUT_MS,
  useCrawlerUa = false
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(targetUrl, {
      headers: {
        "User-Agent": useCrawlerUa ? CRAWLER_USER_AGENT : BROWSER_USER_AGENT,
        Accept:
          "text/html,application/json,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
      },
      redirect: "follow",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    if (res.url && !isSafePublicHttpUrl(res.url)) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOEmbedJson(
  endpoint: string,
  timeoutMs = METHOD_TIMEOUT_MS
): Promise<{ title?: string; author_name?: string } | null> {
  const text = await fetchTextWithTimeout(endpoint, timeoutMs);
  if (!text) return null;
  try {
    return JSON.parse(text) as { title?: string; author_name?: string };
  } catch {
    return null;
  }
}

function extractMetaContent(html: string, attrValue: string): string | null {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
      "i"
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
      "i"
    ),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) {
      const cleaned = decodeHtmlEntities(m[1]).replace(/\s+/g, " ").trim();
      if (cleaned) return cleaned;
    }
  }
  return null;
}

function extractHtmlTitleTag(html: string): string | null {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!m?.[1]) return null;
  const cleaned = decodeHtmlEntities(m[1]).replace(/\s+/g, " ").trim();
  return cleaned || null;
}

async function printTitleViaYtDlp(
  url: string,
  extraArgs: string[] = [],
  timeoutMs = METHOD_TIMEOUT_MS
): Promise<string | null> {
  try {
    const resolved = await getYtDlpPath();
    const ffmpegLoc = getFfmpegLocation();
    const cookiesPath = resolveCookiesPath();

    const args = [
      ...resolved.prefixArgs,
      ...(ffmpegLoc ? ["--ffmpeg-location", ffmpegLoc] : []),
      ...(cookiesPath ? ["--cookies", cookiesPath] : []),
      "--no-playlist",
      "--playlist-items",
      "1",
      "--skip-download",
      "--no-warnings",
      "--no-check-certificates",
      "--geo-bypass",
      "--socket-timeout",
      "3",
      ...extraArgs,
      "--print",
      "title",
      url,
    ];

    const { stdout } = await execFileAsync(resolved.command, args, {
      timeout: timeoutMs,
      maxBuffer: 2 * 1024 * 1024,
      windowsHide: true,
    });

    const firstLine = stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean);
    return sanitizeResolvedTitle(firstLine);
  } catch {
    return null;
  }
}

async function resolveYouTubeTitle(url: string): Promise<string | null> {
  // 1. YouTube oEmbed
  const oembed = await fetchOEmbedJson(
    `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`
  );
  const fromOEmbed = sanitizeResolvedTitle(oembed?.title);
  if (fromOEmbed) return fromOEmbed;

  // 2. HTML <meta property="og:title"> / <title>
  const html = await fetchTextWithTimeout(url);
  if (html) {
    const ogTitle = extractMetaContent(html, "og:title");
    const validOg = sanitizeResolvedTitle(ogTitle);
    if (validOg) return validOg;

    const tagTitle = extractHtmlTitleTag(html)?.replace(/\s*-\s*YouTube$/i, "");
    const validTag = sanitizeResolvedTitle(tagTitle);
    if (validTag) return validTag;
  }

  // 3. yt-dlp --print title
  return await printTitleViaYtDlp(
    url,
    ["--force-ipv4", "--extractor-args", "youtube:player_client=tv_embedded,android_vr"],
    4000
  );
}

async function resolveSpotifyTitle(url: string): Promise<string | null> {
  // 1. Spotify oEmbed (fast official endpoint)
  const oembedPromise = fetchOEmbedJson(
    `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`
  );
  // 2. Crawler OG meta fetch in parallel for artist + title ("Artist - Title")
  const htmlPromise = fetchTextWithTimeout(url, METHOD_TIMEOUT_MS, true);

  const [oembed, html] = await Promise.all([oembedPromise, htmlPromise]);
  const oembedTitle = sanitizeResolvedTitle(oembed?.title);

  if (html) {
    const ogTitle =
      sanitizeResolvedTitle(extractMetaContent(html, "og:title")) ||
      oembedTitle;
    const musician = sanitizeResolvedTitle(
      extractMetaContent(html, "music:musician_description")
    );
    const ogDesc = extractMetaContent(html, "og:description");

    if (ogTitle && musician) {
      return ogTitle.toLowerCase().includes(musician.toLowerCase())
        ? ogTitle
        : `${musician} - ${ogTitle}`;
    }

    if (ogTitle && ogDesc) {
      const cleanedDesc = ogDesc.replace(/^Listen to .+ on Spotify\.\s*/i, "");
      const artistCandidate = cleanedDesc.split("·")[0]?.trim();
      if (
        artistCandidate &&
        artistCandidate.length < 60 &&
        !ogTitle.toLowerCase().includes(artistCandidate.toLowerCase()) &&
        !/spotify/i.test(artistCandidate)
      ) {
        return `${artistCandidate} - ${ogTitle}`;
      }
    }

    if (ogTitle) return ogTitle;
  }

  return oembedTitle;
}

async function resolveSoundCloudTitle(url: string): Promise<string | null> {
  // 1. SoundCloud oEmbed
  const oembed = await fetchOEmbedJson(
    `https://soundcloud.com/oembed?url=${encodeURIComponent(url)}&format=json`
  );
  const fromOEmbed = sanitizeResolvedTitle(oembed?.title);
  if (fromOEmbed) return fromOEmbed;

  // 2. HTML og:title
  const html = await fetchTextWithTimeout(url);
  if (html) {
    const ogTitle = sanitizeResolvedTitle(extractMetaContent(html, "og:title"));
    if (ogTitle) return ogTitle;
  }

  // 3. yt-dlp --print title
  return await printTitleViaYtDlp(url, [], 4000);
}

async function resolveTikTokTitle(url: string): Promise<string | null> {
  // 1. TikTok oEmbed
  const oembed = await fetchOEmbedJson(
    `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`
  );
  if (oembed) {
    const t = sanitizeResolvedTitle(oembed.title);
    const author = sanitizeResolvedTitle(oembed.author_name);
    if (author && t) {
      return t.toLowerCase().startsWith(author.toLowerCase())
        ? t
        : `${author} - ${t}`;
    }
    if (t) return t;
    if (author) return `${author} (TikTok Audio)`;
  }

  // 2. HTML og:title / og:description
  const html = await fetchTextWithTimeout(url, METHOD_TIMEOUT_MS, true);
  if (html) {
    const ogDesc = sanitizeResolvedTitle(
      extractMetaContent(html, "og:description")
    );
    const ogTitle = sanitizeResolvedTitle(
      extractMetaContent(html, "og:title")?.replace(/\s*\|\s*TikTok$/i, "")
    );
    if (ogTitle && ogDesc && !ogTitle.includes(ogDesc)) {
      return `${ogTitle} - ${ogDesc}`.slice(0, 140);
    }
    if (ogDesc) return ogDesc.slice(0, 140);
    if (ogTitle) return ogTitle;
  }

  // 3. yt-dlp --print title
  return await printTitleViaYtDlp(url, [], 4000);
}

function cleanInstagramMetaText(raw: string | null): string | null {
  if (!raw) return null;
  // Example og:title: 'Username on Instagram: "Song / caption text"'
  const onIgMatch = raw.match(/^(.+?)\s+on\s+Instagram:\s*["“]?([\s\S]*?)["”]?$/i);
  if (onIgMatch) {
    const author = onIgMatch[1].trim();
    const caption = onIgMatch[2].replace(/\s+/g, " ").trim();
    if (author && caption) return `${author} - ${caption}`.slice(0, 140);
    if (author) return `${author} (Instagram Audio)`;
  }
  // Example og:description: '12K likes, 100 comments - username on January 1, 2026: "Caption"'
  const descMatch = raw.match(
    /-\s*([a-zA-Z0-9._]+)\s+on\s+[^:]+:\s*["“]?([\s\S]*?)["”]?$/i
  );
  if (descMatch) {
    const user = descMatch[1].trim();
    const caption = descMatch[2].replace(/\s+/g, " ").trim();
    if (user && caption) return `${user} - ${caption}`.slice(0, 140);
    if (user) return `${user} (Instagram Audio)`;
  }
  return sanitizeResolvedTitle(raw.replace(/\s*•\s*Instagram.*$/i, ""));
}

async function resolveInstagramTitle(url: string): Promise<string | null> {
  // 1. Scrape <meta property="og:title"> / <meta property="og:description"> with crawler UA
  const html =
    (await fetchTextWithTimeout(url, METHOD_TIMEOUT_MS, true)) ||
    (await fetchTextWithTimeout(url, METHOD_TIMEOUT_MS, false));
  if (html) {
    const fromOgTitle = cleanInstagramMetaText(
      extractMetaContent(html, "og:title")
    );
    if (fromOgTitle) return fromOgTitle;

    const fromOgDesc = cleanInstagramMetaText(
      extractMetaContent(html, "og:description")
    );
    if (fromOgDesc) return fromOgDesc;

    const fromTitleTag = cleanInstagramMetaText(extractHtmlTitleTag(html));
    if (fromTitleTag) return fromTitleTag;
  }

  // 2. Fallback: yt-dlp --print title
  return await printTitleViaYtDlp(url, [], 4000);
}

async function resolveGenericTitle(url: string): Promise<string | null> {
  const html =
    (await fetchTextWithTimeout(url, METHOD_TIMEOUT_MS, true)) ||
    (await fetchTextWithTimeout(url, METHOD_TIMEOUT_MS, false));
  if (html) {
    const ogTitle = sanitizeResolvedTitle(extractMetaContent(html, "og:title"));
    if (ogTitle) return ogTitle;

    const tagTitle = sanitizeResolvedTitle(extractHtmlTitleTag(html));
    if (tagTitle) return tagTitle;
  }

  return await printTitleViaYtDlp(url, [], 4000);
}

function buildHumanReadableSlugFallback(
  url: string,
  platform: PlatformCode
): string {
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split("/").filter(Boolean);
    const lastSlug = parts[parts.length - 1] || parsed.hostname;
    const readableSlug = decodeURIComponent(lastSlug)
      .replace(/[-_]+/g, " ")
      .trim();

    switch (platform) {
      case "YT":
        return `YouTube Track (${parsed.searchParams.get("v") || readableSlug})`;
      case "SP":
        return `Spotify Track (${readableSlug})`;
      case "SC":
        return parts.length >= 2
          ? `${parts[0].replace(/[-_]+/g, " ")} - ${readableSlug}`
          : `SoundCloud Track (${readableSlug})`;
      case "TT":
        return `TikTok Audio (${readableSlug})`;
      case "IG":
        return `Instagram Audio (${readableSlug})`;
      case "FB":
        return `Facebook Audio (${readableSlug})`;
      case "X":
        return `X Audio (${readableSlug})`;
      default:
        return readableSlug || "Audio Track";
    }
  } catch {
    return "Audio Track";
  }
}

/**
 * Centralized Multi-Platform Real-Time Title Resolver:
 * - 1-hour in-memory cache
 * - Strict 3s timeout per method
 * - Never returns a raw http(s):// URL
 */
export async function resolveTrackTitle(rawUrl: string): Promise<string> {
  const url = validateExternalMediaUrl(normalizeMediaUrl(rawUrl));
  const cached = titleCache.get(url);
  if (cached && cached.expiresAt > Date.now() && !isRawUrlOrEmpty(cached.title)) {
    return cached.title;
  }

  const platform = detectPlatform(url);
  let resolved: string | null = null;

  switch (platform) {
    case "YT":
      resolved = await resolveYouTubeTitle(url);
      break;
    case "SP":
      resolved = await resolveSpotifyTitle(url);
      break;
    case "SC":
      resolved = await resolveSoundCloudTitle(url);
      break;
    case "TT":
      resolved = await resolveTikTokTitle(url);
      break;
    case "IG":
      resolved = await resolveInstagramTitle(url);
      break;
    default:
      resolved = await resolveGenericTitle(url);
      break;
  }

  if (resolved && !isRawUrlOrEmpty(resolved)) {
    titleCache.set(url, {
      title: resolved,
      expiresAt: Date.now() + TITLE_CACHE_TTL_MS,
    });
    return resolved;
  }

  return buildHumanReadableSlugFallback(url, platform);
}
