import { NextRequest, NextResponse } from "next/server";
import { getPublicStats, recordStatsPing } from "@/lib/server-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function extractClientIp(req: NextRequest): string {
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const xff = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xff) return xff;
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

function extractLocation(req: NextRequest): string {
  const country = req.headers.get("cf-ipcountry")?.trim();
  const city = req.headers.get("cf-ipcity")?.trim();
  if (city && country) return `${city}, ${country}`;
  if (country) return country;
  return "Unknown";
}

export async function GET(req: NextRequest) {
  const shouldTrack = req.nextUrl.searchParams.get("track") === "1";
  const stats = shouldTrack
    ? recordStatsPing({
        sessionId: `visit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        isNewVisit: true,
        ip: extractClientIp(req),
        location: extractLocation(req),
      })
    : getPublicStats();

  return NextResponse.json(stats, {
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      sessionId?: string;
      isNewVisit?: boolean;
      username?: string;
    };

    const sessionId =
      body?.sessionId?.trim() ||
      `anon_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const stats = recordStatsPing({
      sessionId,
      isNewVisit: Boolean(body?.isNewVisit),
      ip: extractClientIp(req),
      location: extractLocation(req),
      username: body?.username?.trim() || undefined,
    });

    return NextResponse.json(stats, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        activeUsers: 1,
        totalUsers: 0,
        totalAudios: 0,
        totalVisits: 1,
        error: err instanceof Error ? err.message : "Stats error",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  }
}
