import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/server-crypto";
import {
  deleteUserApiProfile,
  getPublicUserSettings,
  getUserById,
  migrateLocalProfilesIfEmpty,
  saveUserApiProfile,
  switchUserApiProfile,
  updateUserConcurrency,
  updateUserProfileMeta,
} from "@/lib/server-db";
import type { OwnerType } from "@/types/audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolveAuthenticatedUserId(
  req: NextRequest,
  fallbackUserId?: string
): string | null {
  const fromCookie = getSessionUserId(req);
  if (fromCookie) return fromCookie;

  // Allow explicit userId header/param only if that user exists in DB (seamless session sync)
  const candidate =
    fallbackUserId?.trim() ||
    req.headers.get("x-cva-user-id")?.trim() ||
    req.nextUrl.searchParams.get("userId")?.trim();
  if (candidate && getUserById(candidate)) {
    return candidate;
  }
  return null;
}

export async function GET(req: NextRequest) {
  const userId = resolveAuthenticatedUserId(req);
  if (!userId) {
    return NextResponse.json(
      { error: "Sesi login tidak ditemukan. Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  const settings = getPublicUserSettings(userId);
  return NextResponse.json({ ok: true, ...settings });
}

interface SettingsMutationBody {
  userId?: string;
  action?:
    | "save_profile"
    | "switch_profile"
    | "delete_profile"
    | "update_profile_meta"
    | "update_concurrency"
    | "migrate_local_profiles";
  // Profile fields (also supports direct top-level robloxApiKey / robloxCreatorId / creatorType)
  id?: string;
  profileId?: string;
  label?: string;
  apiKey?: string;
  robloxApiKey?: string;
  ownerType?: OwnerType;
  creatorType?: OwnerType;
  ownerId?: string;
  robloxCreatorId?: string;
  ownerName?: string;
  isConnected?: boolean;
  concurrency?: 1 | 2 | 3 | 4 | 5;
  delayMs?: number;
  profiles?: {
    id?: string;
    label?: string;
    apiKey?: string;
    ownerType?: OwnerType;
    ownerId?: string;
    ownerName?: string;
    isConnected?: boolean;
    lastUsedAt?: string;
  }[];
  activeProfileId?: string | null;
}

async function handleSettingsMutation(req: NextRequest) {
  try {
    const body = (await req.json()) as SettingsMutationBody;
    const userId = resolveAuthenticatedUserId(req, body.userId);
    if (!userId) {
      return NextResponse.json(
        { error: "Sesi login tidak ditemukan. Silakan masuk terlebih dahulu." },
        { status: 401 }
      );
    }

    switch (body.action) {
      case "switch_profile": {
        if (!body.profileId) {
          return NextResponse.json(
            { error: "profileId wajib diisi." },
            { status: 400 }
          );
        }
        const res = switchUserApiProfile(userId, body.profileId);
        return NextResponse.json({ ok: true, ...res });
      }

      case "delete_profile": {
        if (!body.profileId) {
          return NextResponse.json(
            { error: "profileId wajib diisi." },
            { status: 400 }
          );
        }
        const res = deleteUserApiProfile(userId, body.profileId);
        return NextResponse.json({ ok: true, ...res });
      }

      case "update_profile_meta": {
        if (!body.profileId) {
          return NextResponse.json(
            { error: "profileId wajib diisi." },
            { status: 400 }
          );
        }
        const res = updateUserProfileMeta(userId, body.profileId, {
          isConnected: body.isConnected,
          ownerName: body.ownerName,
        });
        return NextResponse.json({ ok: true, ...res });
      }

      case "update_concurrency": {
        const c = body.concurrency;
        const validConcurrency: 1 | 2 | 3 | 4 | 5 =
          c === 1 || c === 2 || c === 3 || c === 4 || c === 5 ? c : 3;
        const delayMs =
          typeof body.delayMs === "number" && body.delayMs >= 0
            ? body.delayMs
            : 0;
        const res = updateUserConcurrency(userId, validConcurrency, delayMs);
        return NextResponse.json({ ok: true, ...res });
      }

      case "migrate_local_profiles": {
        const res = migrateLocalProfilesIfEmpty(
          userId,
          Array.isArray(body.profiles) ? body.profiles : [],
          body.activeProfileId
        );
        return NextResponse.json({ ok: true, ...res });
      }

      case "save_profile":
      default: {
        const rawKey = body.apiKey ?? body.robloxApiKey;
        const ownerType: OwnerType =
          (body.ownerType ?? body.creatorType) === "group" ? "group" : "user";
        const ownerId = (body.ownerId ?? body.robloxCreatorId ?? "").trim();

        if (!ownerId) {
          return NextResponse.json(
            { error: "User ID atau Group ID wajib diisi." },
            { status: 400 }
          );
        }

        const label =
          body.label?.trim() ||
          (ownerType === "group" ? `Group ${ownerId}` : `User ${ownerId}`);

        const res = saveUserApiProfile(userId, {
          id: body.id ?? body.profileId,
          label,
          apiKey: rawKey,
          ownerType,
          ownerId,
          ownerName: body.ownerName,
          isConnected: body.isConnected,
        });
        return NextResponse.json({ ok: true, ...res });
      }
    }
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menyimpan pengaturan akun.",
      },
      { status: 400 }
    );
  }
}

export async function POST(req: NextRequest) {
  return handleSettingsMutation(req);
}

export async function PUT(req: NextRequest) {
  return handleSettingsMutation(req);
}
