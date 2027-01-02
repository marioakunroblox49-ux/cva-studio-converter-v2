"use client";

import React, { useMemo, useState } from "react";
import {
  History,
  Search,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Code2,
  Trash2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import { ModerationBadge } from "./ModerationBadge";
import type { UploadHistoryItem } from "@/types/audio";
import type { Dictionary } from "@/lib/i18n";

interface UploadHistoryPanelProps {
  dict: Dictionary;
  history: UploadHistoryItem[];
  hasApiKey: boolean;
  isCheckingModeration: boolean;
  onBulkCheckModeration: (assetIds: string[]) => void;
  onDeleteItem: (id: string) => void;
  onExportToLuau: (items: UploadHistoryItem[]) => void;
}

type StatusFilter = "all" | "active" | "pending" | "moderated";

export function UploadHistoryPanel({
  dict,
  history,
  hasApiKey,
  isCheckingModeration,
  onBulkCheckModeration,
  onDeleteItem,
  onExportToLuau,
}: UploadHistoryPanelProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const platforms = useMemo(() => {
    const set = new Set<string>();
    for (const item of history) {
      set.add(item.platform);
    }
    return Array.from(set);
  }, [history]);

  const counts = useMemo(() => {
    let active = 0;
    let pending = 0;
    let moderated = 0;
    for (const item of history) {
      if (item.moderationStatus === "Approved") active += 1;
      else if (item.moderationStatus === "Reviewing") pending += 1;
      else if (item.moderationStatus === "Moderated / Removed") moderated += 1;
    }
    return { active, pending, moderated };
  }, [history]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((item) => {
      if (q) {
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesId =
          item.assetId.toLowerCase().includes(q) ||
          `rbxassetid://${item.assetId}`.toLowerCase().includes(q);
        if (!matchesTitle && !matchesId) return false;
      }

      if (statusFilter === "active" && item.moderationStatus !== "Approved") {
        return false;
      }
      if (statusFilter === "pending" && item.moderationStatus !== "Reviewing") {
        return false;
      }
      if (
        statusFilter === "moderated" &&
        item.moderationStatus !== "Moderated / Removed"
      ) {
        return false;
      }

      if (platformFilter !== "all" && item.platform !== platformFilter) {
        return false;
      }

      return true;
    });
  }, [history, search, statusFilter, platformFilter]);

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleCopyActiveIds = async () => {
    const active = history.filter(
      (i) => i.moderationStatus === "Approved" && Boolean(i.assetId)
    );
    if (active.length === 0) return;
    await copyText(
      "copy_active",
      active.map((i) => `${i.title} | rbxassetid://${i.assetId}`).join("\n")
    );
  };

  const handleCopyModeratedIds = async () => {
    const moderated = history.filter(
      (i) =>
        i.moderationStatus === "Moderated / Removed" && Boolean(i.assetId)
    );
    if (moderated.length === 0) return;
    await copyText(
      "copy_moderated",
      moderated.map((i) => `${i.title} | rbxassetid://${i.assetId}`).join("\n")
    );
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  return (
    <SpotlightCard className="p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
            <h2 className="text-sm font-semibold text-[#F5F5F7]">
              {dict.history.title}
            </h2>
            <span className="tabular-nums rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-[#8E8E93]">
              {history.length}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#8E8E93]">{dict.history.subtitle}</p>
          <div className="tabular-nums mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-0.5 font-medium text-emerald-300/90">
              Aktif: {counts.active}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-0.5 font-medium text-amber-200/90">
              Pending: {counts.pending}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/25 bg-red-400/15 px-2.5 py-0.5 font-medium text-red-300">
              Moderasi: {counts.moderated}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={
              !hasApiKey || filtered.length === 0 || isCheckingModeration
            }
            onClick={() =>
              onBulkCheckModeration(filtered.map((item) => item.assetId))
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-white/30 disabled:opacity-40"
          >
            {isCheckingModeration ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.75]" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5 stroke-[1.75]" />
            )}
            {isCheckingModeration
              ? dict.moderation.checking
              : dict.history.bulkCheckModeration}
          </button>

          <button
            type="button"
            disabled={counts.active === 0}
            onClick={handleCopyActiveIds}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-3 py-2 text-xs font-medium text-emerald-200 transition-colors hover:border-emerald-400/40 disabled:opacity-40"
          >
            {copiedKey === "copy_active" ? (
              <Check className="h-3.5 w-3.5 stroke-[1.75]" />
            ) : (
              <Copy className="h-3.5 w-3.5 stroke-[1.75]" />
            )}
            Copy ID Aktif
          </button>

          <button
            type="button"
            disabled={counts.moderated === 0}
            onClick={handleCopyModeratedIds}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/25 bg-red-400/10 px-3 py-2 text-xs font-medium text-red-200 transition-colors hover:border-red-400/40 disabled:opacity-40"
          >
            {copiedKey === "copy_moderated" ? (
              <Check className="h-3.5 w-3.5 stroke-[1.75]" />
            ) : (
              <Copy className="h-3.5 w-3.5 stroke-[1.75]" />
            )}
            Copy ID Moderasi
          </button>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => onExportToLuau(filtered)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#070709] transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            <Code2 className="h-3.5 w-3.5 stroke-[1.75]" />
            {dict.history.exportAllLuau}
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E8E93] stroke-[1.75]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={dict.history.searchPlaceholder}
            className="w-full rounded-xl border border-white/10 bg-black/40 py-2 pl-9 pr-3 text-xs text-[#F5F5F7] placeholder-[#8E8E93]/60 outline-none focus:border-white/30"
          />
        </div>

        <div className="flex items-center rounded-xl border border-white/10 bg-black/30 p-1 text-xs">
          {(
            [
              { id: "all", label: dict.history.filterAll },
              { id: "active", label: "Aktif" },
              { id: "pending", label: "Pending" },
              { id: "moderated", label: "Moderasi" },
            ] as { id: StatusFilter; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`rounded-lg px-3 py-1 font-medium transition-colors ${
                statusFilter === f.id
                  ? "bg-[#FFFFFF] text-[#070709]"
                  : "text-[#8E8E93] hover:text-[#F5F5F7]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          value={platformFilter}
          onChange={(e) => setPlatformFilter(e.target.value)}
          className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-[#F5F5F7] outline-none focus:border-white/30"
        >
          <option value="all">{dict.history.allPlatforms}</option>
          {platforms.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-black/20 py-12 text-center text-xs text-[#8E8E93]">
          {dict.history.empty}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-medium uppercase tracking-wider text-[#8E8E93]">
                <th className="py-3 pr-3">{dict.history.columns.platform}</th>
                <th className="px-3 py-3">{dict.history.columns.title}</th>
                <th className="px-3 py-3">{dict.history.columns.assetId}</th>
                <th className="px-3 py-3">{dict.history.columns.params}</th>
                <th className="px-3 py-3">{dict.history.columns.target}</th>
                <th className="px-3 py-3">{dict.history.columns.uploadedBy}</th>
                <th className="px-3 py-3">{dict.history.columns.uploadedAt}</th>
                <th className="px-3 py-3">{dict.history.columns.moderation}</th>
                <th className="py-3 pl-3 text-right">
                  {dict.history.columns.actions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((item) => {
                const tType =
                  item.targetType ??
                  (item.targetOwner.toLowerCase().includes("group")
                    ? "group"
                    : "user");
                const idMatch = item.targetOwner.match(/(\d+)/);
                const tId = item.targetId || idMatch?.[1] || "";
                const tName =
                  item.targetName ||
                  item.targetOwner
                    .replace(/\s*\((?:User|Group):\s*\d+\)/i, "")
                    .replace(/^(?:User|Group):\s*/i, "")
                    .trim();
                const profileUrl =
                  tId && tType === "group"
                    ? `https://www.roblox.com/groups/${tId}`
                    : tId
                      ? `https://www.roblox.com/users/${tId}/profile`
                      : null;

                return (
                  <tr key={item.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-3">
                      <span className="inline-flex rounded-md border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#F5F5F7]">
                        {item.platform}
                      </span>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-[#F5F5F7]">
                          {item.title}
                        </span>
                        {item.moderationStatus === "Moderated / Removed" && (
                          <ModerationBadge
                            dict={dict}
                            status={item.moderationStatus}
                            reason={item.moderationReason}
                          />
                        )}
                      </div>
                    </td>

                    <td className="tabular-nums px-3 py-3 font-mono text-[#F5F5F7]">
                      rbxassetid://{item.assetId}
                    </td>

                    <td className="tabular-nums px-3 py-3 text-[#8E8E93]">
                      {item.speed}x / {item.playbackSpeed} / {item.format}
                    </td>

                    <td className="px-3 py-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded border border-white/15 bg-white/[0.05] px-1.5 py-0.2 font-mono text-[9px] font-semibold uppercase text-[#F5F5F7]">
                            {tType}
                          </span>
                          <span className="font-medium text-[#F5F5F7]">
                            {tName || "--"}
                          </span>
                        </div>
                        <div className="tabular-nums flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-[#8E8E93]">
                          {profileUrl ? (
                            <a
                              href={profileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:text-[#F5F5F7] hover:underline"
                            >
                              ID: {tId}
                            </a>
                          ) : (
                            <span>ID: {tId || "--"}</span>
                          )}
                          {item.apiProfileLabel && (
                            <span>• via {item.apiProfileLabel}</span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3 font-mono text-[11px] text-[#F5F5F7]">
                      {item.uploadedBy || "Local Session"}
                    </td>

                    <td className="tabular-nums px-3 py-3 text-[11px] text-[#8E8E93]">
                      {formatDate(item.uploadedAt)}
                    </td>

                    <td className="px-3 py-3">
                      <ModerationBadge
                        dict={dict}
                        status={item.moderationStatus}
                        reason={item.moderationReason}
                      />
                    </td>

                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              `hist_${item.id}`,
                              `rbxassetid://${item.assetId}`
                            )
                          }
                          title={dict.upload.copyId}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#F5F5F7] hover:border-white/25"
                        >
                          {copiedKey === `hist_${item.id}` ? (
                            <Check className="h-3.5 w-3.5 stroke-[1.75]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 stroke-[1.75]" />
                          )}
                        </button>

                        <a
                          href={`https://create.roblox.com/store/asset/${item.assetId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={dict.history.openStore}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#F5F5F7] hover:border-white/25"
                        >
                          <ExternalLink className="h-3.5 w-3.5 stroke-[1.75]" />
                        </a>

                        <button
                          type="button"
                          disabled={!hasApiKey || isCheckingModeration}
                          onClick={() => onBulkCheckModeration([item.assetId])}
                          title={dict.history.recheckModeration}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#8E8E93] hover:border-white/25 hover:text-[#F5F5F7] disabled:opacity-40"
                        >
                          <RefreshCw className="h-3.5 w-3.5 stroke-[1.75]" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onExportToLuau([item])}
                          title={dict.history.exportOneLuau}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#8E8E93] hover:border-white/25 hover:text-[#F5F5F7]"
                        >
                          <Code2 className="h-3.5 w-3.5 stroke-[1.75]" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          title={dict.history.deleteItem}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#8E8E93] hover:border-red-400/30 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5 stroke-[1.75]" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </SpotlightCard>
  );
}
