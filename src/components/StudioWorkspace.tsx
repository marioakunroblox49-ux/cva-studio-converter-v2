"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, Eye, ExternalLink } from "lucide-react";
import type {
  ActiveTab,
  AudioTrackItem,
  ConnectionTestResult,
  ConversionConfig,
  CvaDiscordProfile,
  Locale,
  MultiLinkItem,
  OwnerType,
  RobloxApiProfile,
  RobloxSettings,
  UploadHistoryItem,
} from "@/types/audio";
import { getDictionary } from "@/lib/i18n";
import {
  buildDescriptionTemplate,
  formatPlaybackSpeed,
  getDefaultConfig,
  readAudioDuration,
  stripExtension,
} from "@/lib/audio-utils";
import { detectPlatform } from "@/lib/platform-utils";
import { buildZipArchive, convertAudioTrack } from "@/lib/ffmpeg-engine";
import { uploadTrackToRoblox } from "@/lib/roblox-uploader";
import { checkRobloxModeration } from "@/lib/moderation-client";
import { TopNav } from "./TopNav";
import { AudioDropzone } from "./AudioDropzone";
import { GlobalControls } from "./GlobalControls";
import { QueueTable } from "./QueueTable";
import { MultiLinkAutoPanel } from "./MultiLinkAutoPanel";
import { AutoUploadPanel } from "./AutoUploadPanel";
import { UploadHistoryPanel } from "./UploadHistoryPanel";
import { AuthModal } from "./AuthModal";
import { ExportLuauPanel } from "./ExportLuauPanel";
import { ApiSettingsPanel } from "./ApiSettingsPanel";
import { GuidePanel } from "./GuidePanel";
import { LandingPage } from "./LandingPage";

const SETTINGS_STORAGE_KEY = "cva_studio_roblox_settings_v2";
const API_PROFILES_KEY = "cva_roblox_api_profiles";
const ACTIVE_API_PROFILE_ID_KEY = "cva_active_api_profile_id";
const HISTORY_STORAGE_KEY = "cva_studio_upload_history_v2";
const DISCORD_JOINED_KEY = "cva_discord_joined";
const DISCORD_USER_KEY = "cva_discord_user";

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(
        `Request timeout setelah ${Math.round(timeoutMs / 1000)} detik (${url}).`
      );
    }
    throw new Error(
      `Koneksi ke server lokal gagal (${url}). Pastikan server Next.js berjalan.`
    );
  } finally {
    clearTimeout(timer);
  }
}

async function parseJsonResponseSafe<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) {
    return {} as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      `Respon server tidak valid (HTTP ${res.status}): ${text.slice(0, 140)}`
    );
  }
}

const DEFAULT_SETTINGS: RobloxSettings = {
  apiKey: "",
  ownerType: "user",
  userId: "",
  groupId: "",
  concurrency: 3,
  delayMs: 0,
};

interface StudioWorkspaceProps {
  locale: Locale;
}

export function StudioWorkspace({ locale }: StudioWorkspaceProps) {
  const dict = getDictionary(locale);

  const [activeTab, setActiveTab] = useState<ActiveTab>("processor");
  const [config, setConfig] = useState<ConversionConfig>(getDefaultConfig);
  const [tracks, setTracks] = useState<AudioTrackItem[]>([]);
  const [apiProfiles, setApiProfiles] = useState<RobloxApiProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [concurrencyConfig, setConcurrencyConfig] = useState<{
    concurrency: 1 | 2 | 3 | 4 | 5;
    delayMs: number;
  }>({ concurrency: 3, delayMs: 0 });
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(
    null
  );
  const [isProcessingAll, setIsProcessingAll] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const [multiLinkItems, setMultiLinkItems] = useState<MultiLinkItem[]>([]);
  const [isMultiLinkRunning, setIsMultiLinkRunning] = useState(false);
  const [multiLinkElapsed, setMultiLinkElapsed] = useState<number | null>(null);
  const [autoUploadMultiLink, setAutoUploadMultiLink] = useState(true);

  const [uploadHistory, setUploadHistory] = useState<UploadHistoryItem[]>([]);
  const [isCheckingModeration, setIsCheckingModeration] = useState(false);
  const [hasJoinedDiscord, setHasJoinedDiscord] = useState<boolean>(false);
  const [authChecked, setAuthChecked] = useState<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [discordUser, setDiscordUser] = useState<CvaDiscordProfile | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [historyExportOverride, setHistoryExportOverride] = useState<
    AudioTrackItem[] | null
  >(null);
  const [liveStats, setLiveStats] = useState<{
    activeUsers: number;
    totalVisits: number;
  }>({ activeUsers: 1, totalVisits: 1 });

  const tracksRef = useRef<AudioTrackItem[]>(tracks);
  tracksRef.current = tracks;
  const multiLinkRef = useRef<MultiLinkItem[]>(multiLinkItems);
  multiLinkRef.current = multiLinkItems;

  const applyServerSettingsPayload = useCallback(
    (data: {
      profiles?: RobloxApiProfile[];
      activeProfileId?: string | null;
      concurrency?: 1 | 2 | 3 | 4 | 5;
      delayMs?: number;
    }) => {
      if (Array.isArray(data.profiles)) {
        setApiProfiles(data.profiles);
        const validActive =
          data.profiles.find((p) => p.id === data.activeProfileId)?.id ??
          data.profiles[0]?.id ??
          null;
        setActiveProfileId(validActive);
      }
      if (
        data.concurrency === 1 ||
        data.concurrency === 2 ||
        data.concurrency === 3 ||
        data.concurrency === 4 ||
        data.concurrency === 5
      ) {
        setConcurrencyConfig((prev) => ({
          concurrency: data.concurrency!,
          delayMs:
            typeof data.delayMs === "number" ? data.delayMs : prev.delayMs,
        }));
      }
    },
    []
  );

  const syncAccountDataFromServer = useCallback(
    async (userId?: string) => {
      const qs = userId ? `?userId=${encodeURIComponent(userId)}` : "";
      const headers: Record<string, string> = userId
        ? { "x-cva-user-id": userId }
        : {};

      // 1. Fetch Account Settings & Masked API Profiles from Server DB
      const settingsPromise = fetch(`/api/user/settings${qs}`, { headers })
        .then((res) => (res.ok ? res.json() : null))
        .then(
          async (
            srvSettings: {
              profiles?: RobloxApiProfile[];
              activeProfileId?: string | null;
              concurrency?: 1 | 2 | 3 | 4 | 5;
              delayMs?: number;
            } | null
          ) => {
            if (!srvSettings) return;

            // One-time migration if browser had legacy localStorage API keys and server account is still empty
            let localProfilesToMigrate: RobloxApiProfile[] = [];
            let localActiveId: string | null = null;
            try {
              const rawProfiles = localStorage.getItem(API_PROFILES_KEY);
              localActiveId = localStorage.getItem(ACTIVE_API_PROFILE_ID_KEY);
              if (rawProfiles) {
                const parsed = JSON.parse(rawProfiles) as RobloxApiProfile[];
                if (Array.isArray(parsed)) {
                  localProfilesToMigrate = parsed.filter((p) =>
                    Boolean(p.apiKey?.trim())
                  );
                }
              } else {
                const rawLegacy = localStorage.getItem(SETTINGS_STORAGE_KEY);
                if (rawLegacy) {
                  const leg = JSON.parse(rawLegacy) as Partial<RobloxSettings>;
                  if (leg.apiKey?.trim()) {
                    const oType: OwnerType =
                      leg.ownerType === "group" ? "group" : "user";
                    const oId =
                      oType === "group"
                        ? (leg.groupId ?? "")
                        : (leg.userId ?? "");
                    if (oId) {
                      localProfilesToMigrate = [
                        {
                          id: `prof_${Date.now()}`,
                          label: leg.targetName?.trim() || "Default Profile",
                          apiKey: leg.apiKey.trim(),
                          ownerType: oType,
                          ownerId: oId,
                          isConnected: false,
                          lastUsedAt: new Date().toISOString(),
                        },
                      ];
                    }
                  }
                }
              }
            } catch {
              // ignore malformed local cache
            }

            if (
              (!srvSettings.profiles || srvSettings.profiles.length === 0) &&
              localProfilesToMigrate.length > 0
            ) {
              const migRes = await fetch("/api/user/settings", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  ...headers,
                },
                body: JSON.stringify({
                  userId,
                  action: "migrate_local_profiles",
                  profiles: localProfilesToMigrate,
                  activeProfileId: localActiveId,
                }),
              });
              if (migRes.ok) {
                const migrated = (await migRes.json()) as typeof srvSettings;
                applyServerSettingsPayload(migrated ?? {});
              } else {
                applyServerSettingsPayload(srvSettings);
              }
            } else {
              applyServerSettingsPayload(srvSettings);
            }

            // Purge plaintext API keys from browser localStorage
            try {
              localStorage.removeItem(API_PROFILES_KEY);
              localStorage.removeItem(ACTIVE_API_PROFILE_ID_KEY);
              localStorage.removeItem(SETTINGS_STORAGE_KEY);
            } catch {
              // ignore
            }
          }
        )
        .catch(() => {});

      // 2. Fetch Account Upload History & Logs from Server DB
      const historyPromise = fetch(`/api/history${qs}`, { headers })
        .then((res) => (res.ok ? res.json() : null))
        .then(async (data: { items?: UploadHistoryItem[] } | null) => {
          const srvItems = Array.isArray(data?.items) ? data!.items! : [];

          // Migrate any un-synced local history items once before clearing localStorage
          let localOnly: UploadHistoryItem[] = [];
          try {
            const rawHist = localStorage.getItem(HISTORY_STORAGE_KEY);
            if (rawHist) {
              const parsed = JSON.parse(rawHist) as UploadHistoryItem[];
              if (Array.isArray(parsed)) {
                const srvIds = new Set(srvItems.map((s) => s.id));
                const srvAssets = new Set(
                  srvItems.map((s) => s.assetId).filter(Boolean)
                );
                localOnly = parsed.filter(
                  (l) =>
                    !srvIds.has(l.id) &&
                    !(l.assetId && srvAssets.has(l.assetId))
                );
              }
              localStorage.removeItem(HISTORY_STORAGE_KEY);
            }
          } catch {
            // ignore
          }

          if (localOnly.length > 0 && userId) {
            for (const item of localOnly) {
              await fetch("/api/history", {
                method: "POST",
                headers: { "Content-Type": "application/json", ...headers },
                body: JSON.stringify({ userId, item }),
              }).catch(() => {});
            }
            const refreshed = await fetch(`/api/history${qs}`, { headers })
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null);
            if (Array.isArray(refreshed?.items)) {
              setUploadHistory(refreshed.items);
              return;
            }
          }

          setUploadHistory(srvItems);
        })
        .catch(() => {});

      await Promise.all([settingsPromise, historyPromise]);
    },
    [applyServerSettingsPayload]
  );

  // Restore authenticated session strictly from HttpOnly cookie and load settings + history from Server DB
  useEffect(() => {
    try {
      localStorage.removeItem(DISCORD_JOINED_KEY);
      localStorage.removeItem(DISCORD_USER_KEY);
    } catch {
      // ignore
    }

    fetch("/api/users/me")
      .then((res) => res.json())
      .then((data: { ok?: boolean; user?: CvaDiscordProfile | null }) => {
        if (data.ok && data.user) {
          setDiscordUser(data.user);
          setHasJoinedDiscord(true);
          void syncAccountDataFromServer(data.user.userId);
        } else {
          setDiscordUser(null);
          setHasJoinedDiscord(false);
        }
      })
      .catch(() => {
        setHasJoinedDiscord(false);
      })
      .finally(() => {
        setAuthChecked(true);
      });
  }, [syncAccountDataFromServer]);

  const discordUserRef = useRef<CvaDiscordProfile | null>(discordUser);
  discordUserRef.current = discordUser;

  // Real-time stats & visit heartbeat
  useEffect(() => {
    let sessionId = "";
    let isNewVisit = false;
    try {
      const existing = sessionStorage.getItem("cva_visit_sid");
      if (existing) {
        sessionId = existing;
      } else {
        sessionId = `sid_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        sessionStorage.setItem("cva_visit_sid", sessionId);
        isNewVisit = true;
      }
    } catch {
      sessionId = `sid_${Date.now()}`;
      isNewVisit = true;
    }

    const sendPing = (newVisitFlag: boolean) => {
      fetch("/api/stats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          isNewVisit: newVisitFlag,
          username: discordUserRef.current?.username,
        }),
      })
        .then((res) => res.json())
        .then((data: { activeUsers?: number; totalVisits?: number }) => {
          if (
            typeof data.activeUsers === "number" &&
            typeof data.totalVisits === "number"
          ) {
            setLiveStats({
              activeUsers: data.activeUsers,
              totalVisits: data.totalVisits,
            });
          }
        })
        .catch(() => {});
    };

    sendPing(isNewVisit);
    const interval = setInterval(() => sendPing(false), 30000);
    return () => clearInterval(interval);
  }, []);

  const appendHistoryItem = useCallback(
    (entry: Omit<UploadHistoryItem, "id" | "uploadedAt" | "moderationStatus">) => {
      const newEntry: UploadHistoryItem = {
        ...entry,
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        uploadedAt: new Date().toISOString(),
        moderationStatus: "Unknown",
        moderationReason: null,
      };
      setUploadHistory((prev) => {
        const filtered = prev.filter(
          (p) => !(newEntry.assetId && p.assetId === newEntry.assetId)
        );
        return [newEntry, ...filtered];
      });

      const uid = discordUserRef.current?.userId;
      fetch("/api/history", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(uid ? { "x-cva-user-id": uid } : {}),
        },
        body: JSON.stringify({ userId: uid, item: newEntry }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { items?: UploadHistoryItem[] } | null) => {
          if (Array.isArray(data?.items)) {
            setUploadHistory(data!.items!);
          }
        })
        .catch(() => {
          // ignore
        });
    },
    []
  );

  const resolveOwnerNameRemote = useCallback(
    async (ownerType: OwnerType, ownerId: string): Promise<string | null> => {
      if (!ownerId.trim()) return null;
      try {
        const res = await fetch("/api/roblox/resolve-owner", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ownerType, ownerId: ownerId.trim() }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          ownerName?: string | null;
        };
        return data.ok && data.ownerName ? data.ownerName : null;
      } catch {
        return null;
      }
    },
    []
  );

  const legacyLookupRef = useRef<Set<string>>(new Set());

  // Auto-resolve targetName for legacy upload history items when viewing Riwayat Upload
  useEffect(() => {
    if (activeTab !== "history" || uploadHistory.length === 0) return;

    const pendingTargets = new Map<
      string,
      { ownerType: OwnerType; ownerId: string }
    >();

    for (const item of uploadHistory) {
      if (item.targetName && item.targetId) continue;
      const tType: OwnerType =
        item.targetType ??
        (item.targetOwner.toLowerCase().includes("group") ? "group" : "user");
      const idMatch = item.targetOwner.match(/(\d+)/);
      const tId = item.targetId || idMatch?.[1] || "";
      if (!tId) continue;
      const cacheKey = `${tType}:${tId}`;
      if (!legacyLookupRef.current.has(cacheKey)) {
        legacyLookupRef.current.add(cacheKey);
        pendingTargets.set(cacheKey, { ownerType: tType, ownerId: tId });
      }
    }

    if (pendingTargets.size === 0) return;

    void Promise.all(
      Array.from(pendingTargets.entries()).map(
        async ([key, { ownerType, ownerId }]) => {
          const resolved = await resolveOwnerNameRemote(ownerType, ownerId);
          return { key, ownerType, ownerId, resolved };
        }
      )
    ).then((results) => {
      const map = new Map<string, string>();
      for (const r of results) {
        if (r.resolved) {
          map.set(`${r.ownerType}:${r.ownerId}`, r.resolved);
        }
      }
      if (map.size === 0) return;

      setUploadHistory((prev) => {
        const next = prev.map((item) => {
          const tType: OwnerType =
            item.targetType ??
            (item.targetOwner.toLowerCase().includes("group")
              ? "group"
              : "user");
          const idMatch = item.targetOwner.match(/(\d+)/);
          const tId = item.targetId || idMatch?.[1] || "";
          const resolvedName = map.get(`${tType}:${tId}`);
          if (!resolvedName || (item.targetName && item.targetId)) {
            return item;
          }
          return {
            ...item,
            targetType: tType,
            targetId: tId,
            targetName: resolvedName,
          };
        });
        try {
          localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    });
  }, [activeTab, resolveOwnerNameRemote, uploadHistory]);

  const handleDeleteHistoryItem = useCallback((id: string) => {
    setUploadHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    const uid = discordUserRef.current?.userId;
    if (uid) {
      fetch(
        `/api/history?userId=${encodeURIComponent(uid)}&id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      ).catch(() => {});
    }
  }, []);

  const activeProfile = useMemo(
    () => apiProfiles.find((p) => p.id === activeProfileId) ?? null,
    [apiProfiles, activeProfileId]
  );

  const settings = useMemo<RobloxSettings>(() => {
    if (!activeProfile) {
      return {
        ...DEFAULT_SETTINGS,
        concurrency: concurrencyConfig.concurrency,
        delayMs: concurrencyConfig.delayMs,
      };
    }
    return {
      apiKey:
        activeProfile.apiKey ||
        activeProfile.maskedApiKey ||
        (activeProfile.hasApiKey ? "__SERVER_SAVED__" : ""),
      hasApiKey: Boolean(
        activeProfile.hasApiKey ||
          activeProfile.maskedApiKey ||
          activeProfile.apiKey?.trim()
      ),
      maskedApiKey: activeProfile.maskedApiKey,
      activeProfileId: activeProfile.id,
      ownerType: activeProfile.ownerType,
      userId: activeProfile.ownerType === "user" ? activeProfile.ownerId : "",
      groupId: activeProfile.ownerType === "group" ? activeProfile.ownerId : "",
      targetName: activeProfile.ownerName || activeProfile.label,
      concurrency: concurrencyConfig.concurrency,
      delayMs: concurrencyConfig.delayMs,
    };
  }, [activeProfile, concurrencyConfig]);

  const handleCheckModeration = useCallback(
    async (assetIds: string[]) => {
      if (!settings.apiKey.trim() || assetIds.length === 0) return;
      setIsCheckingModeration(true);
      try {
        const resultMap = await checkRobloxModeration(
          assetIds,
          settings.apiKey
        );

        setTracks((prev) =>
          prev.map((t) =>
            t.assetId && resultMap[t.assetId]
              ? {
                  ...t,
                  moderationStatus: resultMap[t.assetId].status,
                  moderationReason: resultMap[t.assetId].reason,
                }
              : t
          )
        );

        setMultiLinkItems((prev) =>
          prev.map((m) =>
            m.assetId && resultMap[m.assetId]
              ? {
                  ...m,
                  moderationStatus: resultMap[m.assetId].status,
                  moderationReason: resultMap[m.assetId].reason,
                }
              : m
          )
        );

        setUploadHistory((prev) => {
          const next = prev.map((h) =>
            resultMap[h.assetId]
              ? {
                  ...h,
                  moderationStatus: resultMap[h.assetId].status,
                  moderationReason: resultMap[h.assetId].reason,
                }
              : h
          );
          try {
            localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });

        const uid = discordUserRef.current?.userId;
        if (uid) {
          fetch("/api/history", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: uid, updates: resultMap }),
          }).catch(() => {});
        }
      } finally {
        setIsCheckingModeration(false);
      }
    },
    [settings.apiKey]
  );

  const handleSaveDiscordProfile = useCallback(
    (profile: CvaDiscordProfile) => {
      setDiscordUser(profile);
      setHasJoinedDiscord(true);
      setAuthModalOpen(false);
      setIsEditingProfile(false);
      setTestResult(null);

      void syncAccountDataFromServer(profile.userId);
    },
    [syncAccountDataFromServer]
  );

  const handleLogoutDiscordProfile = useCallback(() => {
    // End server session cookie only; NEVER deletes user settings, API keys, or upload history in DB
    fetch("/api/users/logout", { method: "POST" }).catch(() => {});

    try {
      localStorage.removeItem(DISCORD_JOINED_KEY);
      localStorage.removeItem(DISCORD_USER_KEY);
      localStorage.removeItem(API_PROFILES_KEY);
      localStorage.removeItem(ACTIVE_API_PROFILE_ID_KEY);
      localStorage.removeItem(SETTINGS_STORAGE_KEY);
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // ignore
    }

    // Clear only transient browser UI memory and return to Landing Page
    setDiscordUser(null);
    setHasJoinedDiscord(false);
    setAuthModalOpen(false);
    setIsEditingProfile(false);
    setApiProfiles([]);
    setActiveProfileId(null);
    setUploadHistory([]);
    setTestResult(null);
  }, []);

  const handleSaveApiProfile = useCallback(
    (data: {
      id?: string;
      label: string;
      apiKey: string;
      ownerType: OwnerType;
      ownerId: string;
    }) => {
      setTestResult(null);
      const uid = discordUserRef.current?.userId;
      const targetId =
        data.id ??
        (typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `prof_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);

      void (async () => {
        const resolvedName = await resolveOwnerNameRemote(
          data.ownerType,
          data.ownerId
        );
        const res = await fetch("/api/user/settings", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(uid ? { "x-cva-user-id": uid } : {}),
          },
          body: JSON.stringify({
            userId: uid,
            action: "save_profile",
            id: targetId,
            label: data.label,
            apiKey: data.apiKey || undefined,
            ownerType: data.ownerType,
            ownerId: data.ownerId,
            ...(resolvedName ? { ownerName: resolvedName } : {}),
          }),
        });
        if (res.ok) {
          const payload = await res.json();
          applyServerSettingsPayload(payload);
        }
      })();
    },
    [applyServerSettingsPayload, resolveOwnerNameRemote]
  );

  const handleSwitchApiProfile = useCallback(
    (id: string) => {
      setTestResult(null);
      setActiveProfileId(id);
      const uid = discordUserRef.current?.userId;
      fetch("/api/user/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(uid ? { "x-cva-user-id": uid } : {}),
        },
        body: JSON.stringify({
          userId: uid,
          action: "switch_profile",
          profileId: id,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((payload) => {
          if (payload) applyServerSettingsPayload(payload);
        })
        .catch(() => {});
    },
    [applyServerSettingsPayload]
  );

  const handleDeleteApiProfile = useCallback(
    (id: string) => {
      setTestResult(null);
      const uid = discordUserRef.current?.userId;
      fetch("/api/user/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(uid ? { "x-cva-user-id": uid } : {}),
        },
        body: JSON.stringify({
          userId: uid,
          action: "delete_profile",
          profileId: id,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((payload) => {
          if (payload) applyServerSettingsPayload(payload);
        })
        .catch(() => {});
    },
    [applyServerSettingsPayload]
  );

  const handleProfileTestResult = useCallback(
    (profileId: string, result: ConnectionTestResult) => {
      setTestResult(result);
      const uid = discordUserRef.current?.userId;
      const targetProf = apiProfiles.find((p) => p.id === profileId);

      void (async () => {
        let resolvedName: string | undefined;
        if (targetProf && !targetProf.ownerName) {
          resolvedName =
            (await resolveOwnerNameRemote(
              targetProf.ownerType,
              targetProf.ownerId
            )) ?? undefined;
        }
        const res = await fetch("/api/user/settings", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(uid ? { "x-cva-user-id": uid } : {}),
          },
          body: JSON.stringify({
            userId: uid,
            action: "update_profile_meta",
            profileId,
            isConnected: result.ok,
            ...(resolvedName ? { ownerName: resolvedName } : {}),
          }),
        });
        if (res.ok) {
          const payload = await res.json();
          applyServerSettingsPayload(payload);
        }
      })();
    },
    [apiProfiles, applyServerSettingsPayload, resolveOwnerNameRemote]
  );

  const handleChangeConcurrency = useCallback(
    (concurrency: 1 | 2 | 3 | 4 | 5, delayMs: number) => {
      setConcurrencyConfig({ concurrency, delayMs });
      const uid = discordUserRef.current?.userId;
      fetch("/api/user/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(uid ? { "x-cva-user-id": uid } : {}),
        },
        body: JSON.stringify({
          userId: uid,
          action: "update_concurrency",
          concurrency,
          delayMs,
        }),
      }).catch(() => {});
    },
    []
  );

  const updateConfig = useCallback((next: ConversionConfig) => {
    setConfig(next);
    const playback = formatPlaybackSpeed(next.speed);
    setTracks((prev) =>
      prev.map((track) => {
        if (track.processingStatus === "pending") {
          return {
            ...track,
            appliedSpeed: next.speed,
            appliedPlaybackSpeed: playback,
            appliedFormat: next.format,
            appliedBitrate: next.bitrate,
            appliedPitchMode: next.pitchMode,
            newDuration:
              track.originalDuration !== null
                ? track.originalDuration / next.speed
                : null,
          };
        }
        return track;
      })
    );
  }, []);

  const handleFilesAdded = useCallback(
    async (files: File[]) => {
      const playback = formatPlaybackSpeed(config.speed);

      const newItems: AudioTrackItem[] = await Promise.all(
        files.map(async (file) => {
          const duration = await readAudioDuration(file);
          return {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
            file,
            originalName: file.name,
            title: stripExtension(file.name),
            originalDuration: duration,
            newDuration: duration !== null ? duration / config.speed : null,
            originalSize: file.size,
            outputBlob: null,
            outputUrl: null,
            outputSize: null,
            outputFileName: null,
            appliedSpeed: config.speed,
            appliedPlaybackSpeed: playback,
            appliedFormat: config.format,
            appliedBitrate: config.bitrate,
            appliedPitchMode: config.pitchMode,
            processingStatus: "pending",
            processingProgress: 0,
            processingError: null,
            uploadStatus: "idle",
            uploadProgress: 0,
            uploadError: null,
            operationId: null,
            assetId: null,
          };
        })
      );

      setTracks((prev) => [...prev, ...newItems]);
    },
    [config]
  );

  const updateTrack = useCallback(
    (id: string, patch: Partial<AudioTrackItem>) => {
      setTracks((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const handleRemoveTrack = useCallback((id: string) => {
    setTracks((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target?.outputUrl) {
        URL.revokeObjectURL(target.outputUrl);
      }
      return prev.filter((t) => t.id !== id);
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setTracks((prev) => {
      prev.forEach((t) => {
        if (t.outputUrl) URL.revokeObjectURL(t.outputUrl);
      });
      return [];
    });
  }, []);

  const processSingleTrack = useCallback(
    async (trackId: string) => {
      const track = tracksRef.current.find((t) => t.id === trackId);
      if (!track) return;

      if (track.outputUrl) {
        URL.revokeObjectURL(track.outputUrl);
      }

      const targetSpeed = config.speed;
      const targetPlayback = formatPlaybackSpeed(targetSpeed);

      updateTrack(trackId, {
        processingStatus: "processing",
        processingProgress: 1,
        processingError: null,
        appliedSpeed: targetSpeed,
        appliedPlaybackSpeed: targetPlayback,
        appliedFormat: config.format,
        appliedBitrate: config.bitrate,
        appliedPitchMode: config.pitchMode,
      });

      try {
        const result = await convertAudioTrack({
          file: track.file,
          speed: targetSpeed,
          format: config.format,
          bitrate: config.bitrate,
          pitchMode: config.pitchMode,
          onProgress: (pct) => {
            updateTrack(trackId, { processingProgress: pct });
          },
        });

        updateTrack(trackId, {
          processingStatus: "done",
          processingProgress: 100,
          outputBlob: result.blob,
          outputUrl: result.url,
          outputSize: result.blob.size,
          outputFileName: result.fileName,
          newDuration:
            result.duration ??
            (track.originalDuration !== null
              ? track.originalDuration / targetSpeed
              : null),
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : dict.errors.ffmpegLoad;
        updateTrack(trackId, {
          processingStatus: "error",
          processingProgress: 0,
          processingError: msg,
        });
      }
    },
    [config, dict.errors.ffmpegLoad, updateTrack]
  );

  const handleProcessAll = useCallback(async () => {
    setIsProcessingAll(true);
    try {
      const idsToProcess = tracksRef.current
        .filter((t) => t.processingStatus !== "done")
        .map((t) => t.id);

      const finalIds =
        idsToProcess.length > 0
          ? idsToProcess
          : tracksRef.current.map((t) => t.id);

      for (const id of finalIds) {
        await processSingleTrack(id);
      }
    } finally {
      setIsProcessingAll(false);
    }
  }, [processSingleTrack]);

  const handleDownloadZip = useCallback(async () => {
    setIsZipping(true);
    try {
      const zipBlob = await buildZipArchive(tracksRef.current);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `CVA_STUDIO_V2_${config.speed}x_${config.format}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsZipping(false);
    }
  }, [config.format, config.speed]);

  const uploadSingleTrack = useCallback(
    async (trackId: string) => {
      const track = tracksRef.current.find((t) => t.id === trackId);
      if (!track || track.processingStatus !== "done") return;

      await uploadTrackToRoblox({
        track,
        settings,
        description: config.descriptionTemplate,
        onStateChange: (patch) => updateTrack(trackId, patch),
      })
        .then((assetId) => {
          const tType: OwnerType =
            activeProfile?.ownerType ?? settings.ownerType;
          const tId =
            activeProfile?.ownerId ??
            (settings.ownerType === "group"
              ? settings.groupId
              : settings.userId);
          const tName =
            activeProfile?.ownerName || activeProfile?.label || tId;
          const targetOwner = activeProfile
            ? `${activeProfile.label} (${tType === "group" ? "Group" : "User"}: ${tId})`
            : tType === "group"
              ? `Group: ${tId}`
              : `User: ${tId}`;
          appendHistoryItem({
            title: track.title,
            assetId,
            platform: "LOCAL",
            speed: track.appliedSpeed,
            playbackSpeed: track.appliedPlaybackSpeed,
            format: `${track.appliedFormat} ${track.appliedBitrate} kbps`,
            targetOwner,
            targetType: tType,
            targetId: tId,
            targetName: tName,
            apiProfileLabel: activeProfile?.label || "Default Profile",
            uploadedBy: discordUser?.username || "Local Session",
          });
        })
        .catch(() => {
          // Error state already set inside uploadTrackToRoblox
        });
    },
    [
      activeProfile,
      appendHistoryItem,
      config.descriptionTemplate,
      discordUser?.username,
      settings,
      updateTrack,
    ]
  );

  const handleStartUpload = useCallback(async () => {
    const candidates = tracksRef.current.filter(
      (t) => t.processingStatus === "done" && t.uploadStatus !== "done"
    );
    if (candidates.length === 0) return;

    setIsUploading(true);
    try {
      let cursor = 0;
      const workerCount = Math.min(settings.concurrency, candidates.length);

      const workers = Array.from({ length: workerCount }, async () => {
        while (cursor < candidates.length) {
          const current = candidates[cursor];
          cursor += 1;
          await uploadSingleTrack(current.id);
          if (cursor < candidates.length && settings.delayMs > 0) {
            await new Promise((r) => setTimeout(r, settings.delayMs));
          }
        }
      });

      await Promise.all(workers);
    } finally {
      setIsUploading(false);
    }
  }, [settings.concurrency, settings.delayMs, uploadSingleTrack]);

  const pendingMultiLinkPatchesRef = useRef<
    Map<string, Partial<MultiLinkItem>>
  >(new Map());
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isRawHttpUrl = useCallback((val?: string | null): boolean => {
    if (!val) return true;
    const trimmed = val.trim();
    return !trimmed || /^https?:\/\//i.test(trimmed);
  }, []);

  const flushMultiLinkPatches = useCallback(() => {
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const pending = pendingMultiLinkPatchesRef.current;
    if (pending.size === 0) return;
    const snapshot = new Map(pending);
    pending.clear();
    setMultiLinkItems((prev) =>
      prev.map((item) => {
        const patch = snapshot.get(item.id);
        if (!patch) return item;
        // Never overwrite an already-resolved real title with a raw URL
        const safePatch =
          patch.title !== undefined &&
          isRawHttpUrl(patch.title) &&
          !isRawHttpUrl(item.title)
            ? { ...patch, title: item.title }
            : patch;
        return { ...item, ...safePatch };
      })
    );
  }, [isRawHttpUrl]);

  const updateMultiLinkItem = useCallback(
    (id: string, patch: Partial<MultiLinkItem>, immediate = false) => {
      const existing = pendingMultiLinkPatchesRef.current.get(id) ?? {};
      pendingMultiLinkPatchesRef.current.set(id, { ...existing, ...patch });

      if (
        immediate ||
        patch.status === "done" ||
        patch.status === "error" ||
        patch.assetId !== undefined
      ) {
        flushMultiLinkPatches();
        return;
      }

      if (!flushTimerRef.current) {
        flushTimerRef.current = setTimeout(() => {
          flushMultiLinkPatches();
        }, 320);
      }
    },
    [flushMultiLinkPatches]
  );

  const runSingleMultiLinkItem = useCallback(
    async (
      item: MultiLinkItem,
      downloadTarget?: string,
      skipMetadata?: boolean
    ) => {
      const targetSpeed = config.speed;
      const targetPlayback = formatPlaybackSpeed(targetSpeed);
      const targetFormat = config.format;
      const targetBitrate = config.bitrate;

      if (autoUploadMultiLink) {
        const hasApiKey = Boolean(settings.apiKey.trim());
        const hasOwner =
          settings.ownerType === "group"
            ? Boolean(settings.groupId.trim())
            : Boolean(settings.userId.trim());
        if (!hasApiKey || !hasOwner) {
          updateMultiLinkItem(item.id, {
            status: "error",
            progress: 0,
            error: dict.multilink.missingApiWarning,
          });
          return;
        }
      }

      const description =
        config.descriptionTemplate ||
        buildDescriptionTemplate(targetSpeed, targetFormat, targetBitrate);
      const ownerId =
        settings.ownerType === "group"
          ? settings.groupId.trim()
          : settings.userId.trim();

      let lastProgressTick = 0;
      let lastStatus: string = item.status;

      try {
        updateMultiLinkItem(item.id, {
          status: skipMetadata ? "downloading" : "extracting",
          progress: skipMetadata ? 28 : 10,
          error: null,
          rateLimitNotice: null,
          appliedSpeed: targetSpeed,
          appliedPlaybackSpeed: targetPlayback,
          appliedFormat: targetFormat,
          appliedBitrate: targetBitrate,
        });

        const res = await fetchWithTimeout(
          "/api/extract/process-and-upload",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              url: item.url,
              downloadTarget: downloadTarget || item.url,
              title: item.title,
              duration: item.duration,
              skipMetadata,
              speed: targetSpeed,
              format: targetFormat,
              bitrate: targetBitrate,
              pitchMode: config.pitchMode,
              description,
              autoUpload: autoUploadMultiLink,
              apiKey: settings.apiKey,
              profileId: activeProfile?.id ?? null,
              userId: discordUser?.userId,
              ownerType: settings.ownerType,
              ownerId,
            }),
          },
          120000
        );

        if (!res.ok || !res.body) {
          const errData = await parseJsonResponseSafe<{ error?: string }>(
            res
          ).catch(() => ({ error: undefined }));
          throw new Error(errData.error || `HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let finalTitle = item.title;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const rawEvent of events) {
            const line = rawEvent
              .split("\n")
              .find((l) => l.startsWith("data: "));
            if (!line) continue;

            const evt = JSON.parse(line.slice(6)) as {
              status?: MultiLinkItem["status"] | "metadata";
              title?: string;
              duration?: number | null;
              progress?: number;
              assetId?: string;
              rateLimitNotice?: string | null;
              error?: string;
            };

            if (evt.title && !isRawHttpUrl(evt.title)) {
              finalTitle = evt.title;
            }

            if (evt.status === "metadata") {
              updateMultiLinkItem(item.id, {
                ...(isRawHttpUrl(finalTitle) ? {} : { title: finalTitle }),
                duration: evt.duration ?? item.duration,
                progress: evt.progress ?? 22,
              });
              continue;
            }

            if (evt.status === "done") {
              // Last-chance title resolution before saving to Live Results / History
              if (isRawHttpUrl(finalTitle)) {
                try {
                  const retryMetaRes = await fetchWithTimeout(
                    "/api/extract/metadata",
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ url: item.url }),
                    },
                    6000
                  );
                  const retryMeta = await parseJsonResponseSafe<{
                    items?: { title: string }[];
                  }>(retryMetaRes);
                  const recovered = retryMeta.items?.[0]?.title;
                  if (recovered && !isRawHttpUrl(recovered)) {
                    finalTitle = recovered;
                  }
                } catch {
                  // fallback kept
                }
              }

              updateMultiLinkItem(item.id, {
                status: "done",
                title: finalTitle,
                duration: evt.duration ?? item.duration,
                progress: 100,
                assetId: evt.assetId ?? null,
                rateLimitNotice: null,
                error: null,
              });

              if (evt.assetId) {
                const tType: OwnerType =
                  activeProfile?.ownerType ?? settings.ownerType;
                const tId = activeProfile?.ownerId ?? ownerId;
                const tName =
                  activeProfile?.ownerName || activeProfile?.label || tId;
                const targetOwner = activeProfile
                  ? `${activeProfile.label} (${tType === "group" ? "Group" : "User"}: ${tId})`
                  : tType === "group"
                    ? `Group: ${tId}`
                    : `User: ${tId}`;

                appendHistoryItem({
                  title: finalTitle,
                  assetId: evt.assetId,
                  sourceUrl: item.url,
                  platform: item.platform,
                  speed: targetSpeed,
                  playbackSpeed: targetPlayback,
                  format: `${targetFormat} ${targetBitrate} kbps`,
                  targetOwner,
                  targetType: tType,
                  targetId: tId,
                  targetName: tName,
                  apiProfileLabel: activeProfile?.label || "Default Profile",
                  uploadedBy: discordUser?.username || "Local Session",
                });
              }
              return;
            }

            if (evt.status === "error") {
              throw new Error(evt.error || "Pipeline gagal diproses.");
            }

            // Throttle pure progress updates every 160ms; apply status/rateLimitNotice changes immediately
            const now = performance.now();
            const statusChanged = Boolean(evt.status && evt.status !== lastStatus);
            if (
              statusChanged ||
              evt.rateLimitNotice !== undefined ||
              now - lastProgressTick >= 160
            ) {
              lastProgressTick = now;
              if (evt.status) lastStatus = evt.status;
              updateMultiLinkItem(item.id, {
                ...(evt.status ? { status: evt.status } : {}),
                ...(evt.progress !== undefined ? { progress: evt.progress } : {}),
                ...(evt.rateLimitNotice !== undefined
                  ? { rateLimitNotice: evt.rateLimitNotice }
                  : {}),
              });
            }
          }
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Pipeline gagal diproses.";
        updateMultiLinkItem(item.id, {
          status: "error",
          progress: 0,
          rateLimitNotice: null,
          error: message,
        });
      }
    },
    [
      activeProfile,
      appendHistoryItem,
      autoUploadMultiLink,
      config.bitrate,
      config.descriptionTemplate,
      config.format,
      config.pitchMode,
      config.speed,
      dict.multilink.missingApiWarning,
      discordUser?.userId,
      discordUser?.username,
      isRawHttpUrl,
      settings.apiKey,
      settings.groupId,
      settings.ownerType,
      settings.userId,
      updateMultiLinkItem,
    ]
  );

  const handleStartMultiLinkPipeline = useCallback(
    async (urls: string[]) => {
      const startedAt = performance.now();
      setIsMultiLinkRunning(true);
      setMultiLinkElapsed(null);

      const playback = formatPlaybackSpeed(config.speed);

      try {
        // Insert all placeholders at once
        const initialPlaceholders = urls.map((url, idx) => {
          const baseId = `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`;
          const platform = detectPlatform(url);
          const placeholder: MultiLinkItem = {
            id: baseId,
            url,
            platform,
            title: url,
            duration: null,
            status: "extracting",
            progress: 8,
            error: null,
            appliedSpeed: config.speed,
            appliedPlaybackSpeed: playback,
            appliedFormat: config.format,
            appliedBitrate: config.bitrate,
            assetId: null,
            outputUrl: null,
            outputFileName: null,
          };
          return placeholder;
        });

        setMultiLinkItems((prev) => [...prev, ...initialPlaceholders]);

        // Overlapping 4-Pool Pipeline:
        // Pool 1 (Metadata, concurrency 10) -> immediately feeds Pool 2 (Download, concurrency 4)
        // Server enforces Pool 3 (FFmpeg, concurrency 2) and Pool 4 (Roblox Upload, concurrency 3)
        type ReadyEntry = {
          item: MultiLinkItem;
          downloadTarget: string;
          hasMetadata: boolean;
        };

        const readyQueue: ReadyEntry[] = [];
        let metadataDone = false;
        const waiters: (() => void)[] = [];

        const notifyWorkers = () => {
          while (waiters.length > 0) {
            const wake = waiters.shift();
            wake?.();
          }
        };

        const enqueueReady = (entry: ReadyEntry) => {
          readyQueue.push(entry);
          notifyWorkers();
        };

        const takeNextReady = async (): Promise<ReadyEntry | null> => {
          while (readyQueue.length === 0) {
            if (metadataDone) return null;
            await new Promise<void>((resolve) => {
              waiters.push(resolve);
            });
          }
          return readyQueue.shift() ?? null;
        };

        // Pool 1: Metadata (concurrency 10)
        let metaCursor = 0;
        const metaConcurrency = Math.min(10, initialPlaceholders.length);
        const metadataWorkers = Array.from(
          { length: metaConcurrency },
          async () => {
            while (metaCursor < initialPlaceholders.length) {
              const idx = metaCursor;
              metaCursor += 1;
              const placeholder = initialPlaceholders[idx];

              try {
                const metaRes = await fetchWithTimeout(
                  "/api/extract/metadata",
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ url: placeholder.url }),
                  },
                  12000
                );
                const metaData = await parseJsonResponseSafe<{
                  items?: {
                    url: string;
                    title: string;
                    duration: number | null;
                    platform: MultiLinkItem["platform"];
                    downloadTarget: string;
                  }[];
                  error?: string;
                }>(metaRes);

                if (
                  !metaRes.ok ||
                  !metaData.items ||
                  metaData.items.length === 0
                ) {
                  throw new Error(metaData.error || "Metadata fallback");
                }

                const first = metaData.items[0];
                const firstItem: MultiLinkItem = {
                  ...placeholder,
                  url: first.url,
                  platform: first.platform,
                  title: first.title,
                  duration: first.duration,
                  status: "pending",
                  progress: 15,
                };
                updateMultiLinkItem(placeholder.id, firstItem);
                enqueueReady({
                  item: firstItem,
                  downloadTarget: first.downloadTarget,
                  hasMetadata: true,
                });
              } catch {
                // Self-healing: pass directly to Pool 2 so backend retries metadata + 4-layer download
                updateMultiLinkItem(placeholder.id, {
                  status: "pending",
                  progress: 12,
                  rateLimitNotice: "Mengoptimalkan jalur...",
                });
                enqueueReady({
                  item: placeholder,
                  downloadTarget: placeholder.url,
                  hasMetadata: false,
                });
              }
            }
          }
        );

        const metadataAllPromise = Promise.allSettled(metadataWorkers).then(
          () => {
            metadataDone = true;
            notifyWorkers();
          }
        );

        // Pool 2: Download + Streaming Process (concurrency 4)
        const downloadConcurrency = Math.min(4, initialPlaceholders.length);
        const downloadWorkers = Array.from(
          { length: downloadConcurrency },
          async () => {
            while (true) {
              const entry = await takeNextReady();
              if (!entry) break;
              const latest =
                multiLinkRef.current.find((m) => m.id === entry.item.id) ??
                entry.item;
              await runSingleMultiLinkItem(
                latest,
                entry.downloadTarget,
                entry.hasMetadata
              ).catch(() => {
                // Error already isolated on the individual item
              });
            }
          }
        );

        await Promise.all([metadataAllPromise, Promise.allSettled(downloadWorkers)]);
        flushMultiLinkPatches();
      } finally {
        setMultiLinkElapsed((performance.now() - startedAt) / 1000);
        setIsMultiLinkRunning(false);
      }
    },
    [
      config.bitrate,
      config.format,
      config.speed,
      flushMultiLinkPatches,
      runSingleMultiLinkItem,
      updateMultiLinkItem,
    ]
  );

  const handleRetryMultiLink = useCallback(
    async (id: string) => {
      const target = multiLinkRef.current.find((m) => m.id === id);
      if (!target) return;
      const startedAt = performance.now();
      setIsMultiLinkRunning(true);
      try {
        await runSingleMultiLinkItem(target, target.url, false);
      } finally {
        setMultiLinkElapsed((performance.now() - startedAt) / 1000);
        setIsMultiLinkRunning(false);
      }
    },
    [runSingleMultiLinkItem]
  );

  const handleRetryFailedMultiLink = useCallback(async () => {
    const failedItems = multiLinkRef.current.filter(
      (m) => m.status === "error"
    );
    if (failedItems.length === 0) return;

    const startedAt = performance.now();
    setIsMultiLinkRunning(true);
    try {
      let cursor = 0;
      const workerCount = Math.min(2, failedItems.length);
      const workers = Array.from({ length: workerCount }, async () => {
        while (cursor < failedItems.length) {
          const current = failedItems[cursor];
          cursor += 1;
          await runSingleMultiLinkItem(current, current.url, false).catch(
            () => {}
          );
          if (cursor < failedItems.length) {
            await new Promise((r) => setTimeout(r, 900));
          }
        }
      });
      await Promise.allSettled(workers);
    } finally {
      setMultiLinkElapsed((performance.now() - startedAt) / 1000);
      setIsMultiLinkRunning(false);
    }
  }, [runSingleMultiLinkItem]);

  const handleClearMultiLink = useCallback(() => {
    setMultiLinkItems((prev) => {
      prev.forEach((item) => {
        if (item.outputUrl) URL.revokeObjectURL(item.outputUrl);
      });
      return [];
    });
    setMultiLinkElapsed(null);
  }, []);

  const handleExportHistoryToLuau = useCallback(
    (items: UploadHistoryItem[]) => {
      const mapped: AudioTrackItem[] = items.map((h) => ({
        id: h.id,
        file: new File([], `${h.title}.ogg`),
        originalName: h.title,
        title: h.title,
        originalDuration: null,
        newDuration: null,
        originalSize: 0,
        outputBlob: null,
        outputUrl: null,
        outputSize: null,
        outputFileName: null,
        appliedSpeed: h.speed,
        appliedPlaybackSpeed: h.playbackSpeed,
        appliedFormat: h.format.startsWith("MP3") ? "MP3" : "OGG",
        appliedBitrate: h.format.includes("192") ? 192 : 256,
        appliedPitchMode: "classic",
        processingStatus: "done",
        processingProgress: 100,
        processingError: null,
        uploadStatus: "done",
        uploadProgress: 100,
        uploadError: null,
        operationId: null,
        assetId: h.assetId,
        moderationStatus: h.moderationStatus,
        moderationReason: h.moderationReason,
      }));
      setHistoryExportOverride(mapped);
      setActiveTab("export");
    },
    []
  );

  const exportableTracks = useMemo<AudioTrackItem[]>(() => {
    if (historyExportOverride) {
      return historyExportOverride;
    }
    const fromMultiLink: AudioTrackItem[] = multiLinkItems
      .filter((m) => m.status === "done")
      .map((m) => ({
        id: m.id,
        file: new File([], m.outputFileName || `${m.title}.ogg`),
        originalName: m.url,
        title: m.title,
        originalDuration: m.duration,
        newDuration: m.duration,
        originalSize: 0,
        outputBlob: null,
        outputUrl: m.outputUrl,
        outputSize: null,
        outputFileName: m.outputFileName,
        appliedSpeed: m.appliedSpeed,
        appliedPlaybackSpeed: m.appliedPlaybackSpeed,
        appliedFormat: m.appliedFormat,
        appliedBitrate: m.appliedBitrate,
        appliedPitchMode: config.pitchMode,
        processingStatus: "done",
        processingProgress: 100,
        processingError: null,
        uploadStatus: m.assetId ? "done" : "idle",
        uploadProgress: m.assetId ? 100 : 0,
        uploadError: null,
        operationId: null,
        assetId: m.assetId,
      }));
    return [...tracks, ...fromMultiLink];
  }, [config.pitchMode, historyExportOverride, multiLinkItems, tracks]);

  const apiStatus: "connected" | "unconfigured" | "error" = testResult
    ? testResult.ok
      ? "connected"
      : "error"
    : settings.apiKey.trim()
      ? "connected"
      : "unconfigured";

  const uploadedCount =
    tracks.filter((t) => t.uploadStatus === "done").length +
    multiLinkItems.filter((m) => m.status === "done" && Boolean(m.assetId))
      .length;

  const autoCheckedHistoryRef = useRef(false);

  // Auto-check unchecked/reviewing items once when Riwayat Upload tab is opened
  useEffect(() => {
    if (activeTab !== "history") {
      autoCheckedHistoryRef.current = false;
      return;
    }
    if (autoCheckedHistoryRef.current) return;
    if (!settings.apiKey.trim() || isCheckingModeration) return;
    const candidates = uploadHistory
      .filter(
        (h) =>
          Boolean(h.assetId) &&
          (h.moderationStatus === "Unknown" ||
            h.moderationStatus === "Reviewing")
      )
      .map((h) => h.assetId);
    if (candidates.length === 0) return;
    autoCheckedHistoryRef.current = true;
    void handleCheckModeration(candidates);
  }, [
    activeTab,
    handleCheckModeration,
    isCheckingModeration,
    settings.apiKey,
    uploadHistory,
  ]);

  if (!authChecked) {
    return <div className="min-h-screen bg-[#070709]" />;
  }

  if (!hasJoinedDiscord) {
    return (
      <>
        {authModalOpen && (
          <AuthModal
            dict={dict}
            initialProfile={null}
            isEditing={false}
            onCancelEdit={() => setAuthModalOpen(false)}
            onEnter={handleSaveDiscordProfile}
          />
        )}
        <LandingPage
          locale={locale}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen pb-16">
      {isEditingProfile && (
        <AuthModal
          dict={dict}
          initialProfile={discordUser}
          isEditing={true}
          onCancelEdit={() => setIsEditingProfile(false)}
          onEnter={handleSaveDiscordProfile}
        />
      )}

      <TopNav
        locale={locale}
        dict={dict}
        activeTab={activeTab}
        onTabChange={(tab) => {
          if (tab !== "export") setHistoryExportOverride(null);
          setActiveTab(tab);
        }}
        apiStatus={apiStatus}
        queueCount={tracks.length}
        multiLinkCount={multiLinkItems.length}
        uploadedCount={uploadedCount}
        historyCount={uploadHistory.length}
        discordUser={discordUser}
        onEditProfile={() => setIsEditingProfile(true)}
        onLogoutProfile={handleLogoutDiscordProfile}
        apiProfiles={apiProfiles}
        activeApiProfileId={activeProfileId}
        onSwitchApiProfile={handleSwitchApiProfile}
      />

      <main
        className={`relative z-0 mx-auto max-w-7xl space-y-5 px-4 pt-6 sm:px-6 ${
          hasJoinedDiscord && !isEditingProfile ? "dashboard-stagger-in" : ""
        }`}
      >
        {activeTab === "processor" && (
          <>
            <AudioDropzone dict={dict} onFilesAdded={handleFilesAdded} />
            <GlobalControls
              dict={dict}
              config={config}
              onChange={updateConfig}
            />
            <QueueTable
              dict={dict}
              tracks={tracks}
              isProcessingAll={isProcessingAll}
              isZipping={isZipping}
              onUpdateTitle={(id, title) => updateTrack(id, { title })}
              onRemoveTrack={handleRemoveTrack}
              onClearAll={handleClearAll}
              onProcessAll={handleProcessAll}
              onProcessOne={processSingleTrack}
              onDownloadZip={handleDownloadZip}
            />
          </>
        )}

        {activeTab === "multilink" && (
          <MultiLinkAutoPanel
            dict={dict}
            config={config}
            settings={settings}
            discordUser={discordUser}
            items={multiLinkItems}
            isRunning={isMultiLinkRunning}
            isCheckingModeration={isCheckingModeration}
            elapsedSeconds={multiLinkElapsed}
            autoUploadEnabled={autoUploadMultiLink}
            onToggleAutoUpload={setAutoUploadMultiLink}
            onStartPipeline={handleStartMultiLinkPipeline}
            onRetryItem={handleRetryMultiLink}
            onRetryFailed={handleRetryFailedMultiLink}
            onCheckModeration={handleCheckModeration}
            onUpdateTitle={(id, title) => updateMultiLinkItem(id, { title })}
            onClearItems={handleClearMultiLink}
            onGoToSettings={() => setActiveTab("settings")}
          />
        )}

        {activeTab === "upload" && (
          <AutoUploadPanel
            dict={dict}
            tracks={tracks}
            settings={settings}
            descriptionTemplate={config.descriptionTemplate}
            isUploading={isUploading}
            isCheckingModeration={isCheckingModeration}
            onStartUpload={handleStartUpload}
            onRetryOne={uploadSingleTrack}
            onCheckModeration={handleCheckModeration}
            onGoToSettings={() => setActiveTab("settings")}
          />
        )}

        {activeTab === "history" && (
          <UploadHistoryPanel
            dict={dict}
            history={uploadHistory}
            hasApiKey={Boolean(settings.apiKey.trim())}
            isCheckingModeration={isCheckingModeration}
            onBulkCheckModeration={handleCheckModeration}
            onDeleteItem={handleDeleteHistoryItem}
            onExportToLuau={handleExportHistoryToLuau}
          />
        )}

        {activeTab === "export" && (
          <ExportLuauPanel dict={dict} tracks={exportableTracks} />
        )}

        {activeTab === "settings" && (
          <ApiSettingsPanel
            dict={dict}
            profiles={apiProfiles}
            activeProfileId={activeProfileId}
            settings={settings}
            onSaveProfile={handleSaveApiProfile}
            onSwitchProfile={handleSwitchApiProfile}
            onDeleteProfile={handleDeleteApiProfile}
            onProfileTestResult={handleProfileTestResult}
            onChangeConcurrency={handleChangeConcurrency}
            testResult={testResult}
          />
        )}

        {activeTab === "guide" && <GuidePanel />}
      </main>

      <footer className="mx-auto mt-8 max-w-7xl px-4 sm:px-6">
        <div className="liquid-glass flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-3.5 text-xs">
          <div className="tabular-nums flex flex-wrap items-center gap-4 text-[#8E8E93]">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400/90" />
              <Activity className="h-3.5 w-3.5 text-[#F5F5F7] stroke-[1.75]" />
              <span>
                {locale === "id" ? "User Aktif" : "Active Users"}:{" "}
                <strong className="font-semibold text-[#F5F5F7]">
                  {liveStats.activeUsers}
                </strong>
              </span>
            </span>

            <span className="text-white/15">|</span>

            <span className="inline-flex items-center gap-2">
              <Eye className="h-3.5 w-3.5 text-[#F5F5F7] stroke-[1.75]" />
              <span>
                {locale === "id" ? "Total Kunjungan" : "Total Visits"}:{" "}
                <strong className="font-semibold text-[#F5F5F7]">
                  {liveStats.totalVisits}
                </strong>
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="https://discord.gg/Pgg4h5NsN"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:border-white/30 hover:bg-white/[0.08]"
            >
              <ExternalLink className="h-3 w-3 stroke-[1.75]" />
              <span>Discord</span>
            </a>

            <a
              href="https://www.tiktok.com/@cvastudio21?_r=1&_t=ZS-9Cjc4RcSGi0"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:border-white/30 hover:bg-white/[0.08]"
            >
              <ExternalLink className="h-3 w-3 stroke-[1.75]" />
              <span>TikTok</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
