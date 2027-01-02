import net from "node:net";

export class UrlSecurityError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "UrlSecurityError";
    this.status = status;
  }
}

const WHITELISTED_DOMAINS = [
  "youtube.com",
  "youtu.be",
  "spotify.com",
  "soundcloud.com",
  "tiktok.com",
  "instagram.com",
];

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const clean = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (clean === "::1" || clean === "::" || clean.startsWith("::ffff:")) {
    const mappedV4 = clean.replace(/^::ffff:/, "");
    if (net.isIPv4(mappedV4)) return isPrivateOrReservedIpv4(mappedV4);
    return true;
  }
  if (clean.startsWith("fc") || clean.startsWith("fd")) return true; // fc00::/7 ULA
  if (clean.startsWith("fe8") || clean.startsWith("fe9") || clean.startsWith("fea") || clean.startsWith("feb")) {
    return true; // fe80::/10 link-local
  }
  return false;
}

export function isBlockedInternalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "").trim();
  if (!host) return true;

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "ip6-localhost" ||
    host === "metadata.google.internal"
  ) {
    return true;
  }

  const ipVersion = net.isIP(host);
  if (ipVersion === 4) return isPrivateOrReservedIpv4(host);
  if (ipVersion === 6) return isPrivateOrReservedIpv6(host);

  return false;
}

export function isWhitelistedMediaHost(hostname: string): boolean {
  const host = hostname.toLowerCase().trim();
  return WHITELISTED_DOMAINS.some(
    (domain) => host === domain || host.endsWith(`.${domain}`)
  );
}

/**
 * Validates an external user-supplied URL against SSRF:
 * - Only allows http: and https:
 * - Rejects credentials, localhost, private/reserved IPs, and metadata endpoints
 * - Enforces official supported media domain whitelist
 */
export function validateExternalMediaUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new UrlSecurityError("URL tidak valid.", 400);
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new UrlSecurityError(
      "Protokol URL tidak diizinkan. Hanya HTTP/HTTPS yang didukung.",
      400
    );
  }

  if (parsed.username || parsed.password) {
    throw new UrlSecurityError("URL tidak boleh mengandung kredensial.", 400);
  }

  if (!parsed.hostname || isBlockedInternalHostname(parsed.hostname)) {
    throw new UrlSecurityError(
      "URL lokal atau alamat jaringan internal tidak diizinkan.",
      400
    );
  }

  if (!isWhitelistedMediaHost(parsed.hostname)) {
    throw new UrlSecurityError(
      "Domain URL tidak didukung. Gunakan link resmi YouTube, Spotify, SoundCloud, TikTok, atau Instagram.",
      400
    );
  }

  return parsed.toString();
}

/**
 * Checks whether a redirect target / stream CDN URL is safe (non-internal).
 */
export function isSafePublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    if (!parsed.hostname || isBlockedInternalHostname(parsed.hostname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
