import { NextRequest, NextResponse } from "next/server";
import type { OwnerType } from "@/types/audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      ownerType?: OwnerType;
      ownerId?: string;
    };

    const ownerType: OwnerType = body?.ownerType === "group" ? "group" : "user";
    const ownerId = body?.ownerId?.trim();

    if (!ownerId) {
      return NextResponse.json(
        { ok: false, ownerName: null, error: "ownerId wajib diisi." },
        { status: 400 }
      );
    }

    if (ownerType === "user") {
      const res = await fetch(
        `https://users.roblox.com/v1/users/${encodeURIComponent(ownerId)}`,
        { cache: "no-store" }
      );

      if (!res.ok) {
        return NextResponse.json({
          ok: false,
          ownerType,
          ownerId,
          ownerName: null,
        });
      }

      const data = (await res.json()) as {
        name?: string;
        displayName?: string;
      };

      const ownerName = data.name?.trim() || data.displayName?.trim() || null;
      return NextResponse.json({
        ok: Boolean(ownerName),
        ownerType,
        ownerId,
        ownerName,
        displayName: data.displayName ?? null,
        username: data.name ?? null,
      });
    }

    const groupRes = await fetch(
      `https://groups.roblox.com/v1/groups/${encodeURIComponent(ownerId)}`,
      { cache: "no-store" }
    );

    if (!groupRes.ok) {
      return NextResponse.json({
        ok: false,
        ownerType,
        ownerId,
        ownerName: null,
      });
    }

    const groupData = (await groupRes.json()) as { name?: string };
    const ownerName = groupData.name?.trim() || null;
    return NextResponse.json({
      ok: Boolean(ownerName),
      ownerType,
      ownerId,
      ownerName,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        ownerName: null,
        error: err instanceof Error ? err.message : "Resolve owner failed",
      },
      { status: 500 }
    );
  }
}
