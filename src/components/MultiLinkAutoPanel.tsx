"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Link2,
  Play,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  ExternalLink,
  Code2,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import { ModerationBadge } from "./ModerationBadge";
import { SupportQrisCard } from "./SupportQrisCard";
import type {
  ConversionConfig,
  CvaDiscordProfile,
  MultiLinkItem,
  PlatformCode,
  RobloxSettings,
} from "@/types/audio";
import type { Dictionary } from "@/lib/i18n";
import { formatDuration } from "@/lib/audio-utils";
import { detectPlatform, parseLinkLines } from "@/lib/platform-utils";

interface MultiLinkAutoPanelProps {
  dict: Dictionary;
  config: ConversionConfig;
  settings: RobloxSettings;
  discordUser: CvaDiscordProfile | null;
  items: MultiLinkItem[];
  isRunning: boolean;
  isCheckingModeration: boolean;
  elapsedSeconds: number | null;
  autoUploadEnabled: boolean;
  onToggleAutoUpload: (enabled: boolean) => void;
  onStartPipeline: (urls: string[]) => void;
  onRetryItem: (id: string) => void;
  onRetryFailed: () => void;
  onCheckModeration: (assetIds: string[]) => void;
  onUpdateTitle: (id: string, title: string) => void;
  onClearItems: () => void;
  onGoToSettings: () => void;
}

interface MultiLinkResultRowProps {
  item: MultiLinkItem;
  dict: Dictionary;
  isRunning: boolean;
  copiedKey: string | null;
  onCopyText: (key: string, text: string) => void;
  onUpdateTitle: (id: string, title: string) => void;
  onRetryItem: (id: string) => void;
}

const MultiLinkResultRow = memo(function MultiLinkResultRow({
  item,
  dict,
  isRunning,
  copiedKey,
  onCopyText,
  onUpdateTitle,
  onRetryItem,
}: MultiLinkResultRowProps) {
  const luauLine = `{ Id = "rbxassetid://${item.assetId ?? "0"}", Title = "${item.title.replace(/"/g, '\\"')}", PlaybackSpeed = ${item.appliedPlaybackSpeed} },`;

  const renderStatus = () => {
    switch (item.status) {
      case "pending":
        return (
          <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[11px] text-[#8E8E93]">
            {dict.multilink.pipeline.pending}
          </span>
        );
      case "extracting":
      case "downloading":
      case "converting":
      case "uploading": {
        const label =
          item.status === "converting"
            ? `${dict.multilink.pipeline.converting.replace("...", "")} ${item.appliedSpeed}x...`
            : dict.multilink.pipeline[item.status];
        return (
          <div className="min-w-[155px]">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#F5F5F7]">
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-3 w-3 animate-spin stroke-[1.75]" />
                {label}
              </span>
              <span className="tabular-nums">{item.progress}%</span>
            </div>
            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-white transition-all duration-150"
                style={{ width: `${item.progress}%` }}
              />
            </div>
          </div>
        );
      }
      case "done":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-0.5 text-[11px] text-emerald-300/90">
            <CheckCircle2 className="h-3 w-3 stroke-[1.75]" />
            {dict.multilink.pipeline.done}
          </span>
        );
      case "error":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/20 bg-red-400/10 px-2.5 py-0.5 text-[11px] text-red-300/90">
            <AlertCircle className="h-3 w-3 stroke-[1.75]" />
            {dict.multilink.pipeline.error}
          </span>
        );
    }
  };

  return (
    <tr className="animate-tab-in transition-[transform,opacity,background-color] duration-200 hover:bg-white/[0.03]">
      <td className="py-3 pr-3">
        <span className="inline-flex rounded-md border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#F5F5F7]">
          {item.platform}
        </span>
      </td>

      <td className="px-3 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={item.title}
            onChange={(e) => onUpdateTitle(item.id, e.target.value)}
            className="w-full max-w-[240px] rounded-lg border border-transparent bg-transparent px-2 py-1 font-medium text-[#F5F5F7] outline-none transition-colors hover:border-white/15 focus:border-white/30 focus:bg-black/30"
          />
          {item.assetId && (
            <ModerationBadge
              dict={dict}
              status={item.moderationStatus}
              reason={item.moderationReason}
            />
          )}
        </div>
        <div className="px-2 text-[10px] text-[#8E8E93]">
          {item.duration !== null ? `${formatDuration(item.duration)} • ` : ""}
          <span className="inline-block max-w-[220px] truncate align-bottom">
            {item.url}
          </span>
        </div>
      </td>

      <td className="px-3 py-3">
        {renderStatus()}
        {item.rateLimitNotice && (
          <div className="mt-1 max-w-[220px] text-[10px] text-[#8E8E93]">
            {item.rateLimitNotice}
          </div>
        )}
        {item.error && (
          <div className="mt-1 max-w-[220px] text-[10px] text-red-300/90">
            {item.error}
          </div>
        )}
      </td>

      <td className="tabular-nums px-3 py-3 font-mono text-xs text-[#F5F5F7]">
        {item.assetId ? `rbxassetid://${item.assetId}` : "--"}
      </td>

      <td className="tabular-nums px-3 py-3 font-mono text-[#F5F5F7]">
        {item.appliedPlaybackSpeed}
      </td>

      <td className="py-3 pl-3 text-right">
        <div className="inline-flex items-center gap-1.5">
          {item.assetId && (
            <>
              <button
                type="button"
                onClick={() =>
                  onCopyText(`id_${item.id}`, `rbxassetid://${item.assetId}`)
                }
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#F5F5F7] hover:border-white/25"
              >
                {copiedKey === `id_${item.id}` ? (
                  <Check className="h-3 w-3 stroke-[1.75]" />
                ) : (
                  <Copy className="h-3 w-3 stroke-[1.75]" />
                )}
                {copiedKey === `id_${item.id}`
                  ? dict.multilink.copied
                  : dict.multilink.copyId}
              </button>

              <button
                type="button"
                onClick={() => onCopyText(`luau_${item.id}`, luauLine)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#F5F5F7] hover:border-white/25"
              >
                {copiedKey === `luau_${item.id}` ? (
                  <Check className="h-3 w-3 stroke-[1.75]" />
                ) : (
                  <Code2 className="h-3 w-3 stroke-[1.75]" />
                )}
                {copiedKey === `luau_${item.id}`
                  ? dict.multilink.copied
                  : dict.multilink.copyLuauLine}
              </button>
            </>
          )}

          {item.status === "error" && (
            <button
              type="button"
              disabled={isRunning}
              onClick={() => onRetryItem(item.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] text-[#F5F5F7] hover:border-white/30 disabled:opacity-40"
            >
              <RefreshCw className="h-3 w-3 stroke-[1.75]" />
              {dict.multilink.retry}
            </button>
          )}
        </div>
      </td>
    </tr>
  );
});

export function MultiLinkAutoPanel({
  dict,
  config,
  settings,
  discordUser,
  items,
  isRunning,
  isCheckingModeration,
  elapsedSeconds,
  autoUploadEnabled,
  onToggleAutoUpload,
  onStartPipeline,
  onRetryItem,
  onRetryFailed,
  onCheckModeration,
  onUpdateTitle,
  onClearItems,
  onGoToSettings,
}: MultiLinkAutoPanelProps) {
  const [rawInput, setRawInput] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const detectedUrls = useMemo(() => parseLinkLines(rawInput), [rawInput]);
  const detectedPlatforms = useMemo(() => {
    const counts = new Map<PlatformCode, number>();
    for (const url of detectedUrls) {
      const p = detectPlatform(url);
      counts.set(p, (counts.get(p) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [detectedUrls]);

  const hasApiKey = Boolean(settings.apiKey.trim());
  const ownerId =
    settings.ownerType === "group"
      ? settings.groupId.trim()
      : settings.userId.trim();
  const hasOwnerId = Boolean(ownerId);

  const completedUploads = useMemo(
    () => items.filter((i) => i.status === "done" && Boolean(i.assetId)),
    [items]
  );

  const failedCount = useMemo(
    () => items.filter((i) => i.status === "error").length,
    [items]
  );

  const copyText = useCallback(async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  }, []);

  const handleCopyAllResults = async () => {
    const lines = completedUploads.map(
      (item) => `${item.title} -> rbxassetid://${item.assetId}`
    );
    if (lines.length === 0) return;
    await copyText("all_results", lines.join("\n"));
  };

  const bulkRawIds = useMemo(
    () =>
      completedUploads
        .map((i) => `${i.title} | rbxassetid://${i.assetId}`)
        .join("\n"),
    [completedUploads]
  );

  const targetTypeLabel = settings.ownerType === "group" ? "Group" : "User";
  const targetDisplayName =
    settings.targetName?.trim() ||
    (settings.ownerType === "group" ? "Group" : "Personal");

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.from(".gsap-stagger-card", {
        y: 16,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform",
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="space-y-5">
      {/* Multi-Platform Link Input Card */}
      <SpotlightCard className="gsap-stagger-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
              <h2 className="text-sm font-semibold text-[#F5F5F7]">
                {dict.multilink.title}
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#8E8E93]">
              {dict.multilink.subtitle}
            </p>
          </div>

          {detectedUrls.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="tabular-nums text-[11px] text-[#8E8E93]">
                {detectedUrls.length} {dict.multilink.detectedLinks}
              </span>
              {detectedPlatforms.map(([code, count]) => (
                <span
                  key={code}
                  className="tabular-nums rounded-md border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#F5F5F7]"
                >
                  {code} {count}
                </span>
              ))}
            </div>
          )}
        </div>

        {autoUploadEnabled && (!hasApiKey || !hasOwnerId) && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-2.5 text-xs text-red-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 stroke-[1.75]" />
              <span>{dict.multilink.missingApiWarning}</span>
            </div>
            <button
              type="button"
              onClick={onGoToSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-white hover:bg-white/20"
            >
              <Settings className="h-3.5 w-3.5 stroke-[1.75]" />
              {dict.upload.goToSettings}
            </button>
          </div>
        )}

        <textarea
          rows={5}
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          placeholder={dict.multilink.placeholder}
          className="w-full rounded-xl border border-white/10 bg-black/40 p-3.5 font-mono text-xs leading-relaxed text-[#F5F5F7] placeholder-[#8E8E93]/50 outline-none transition-colors focus:border-white/30"
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs text-[#F5F5F7]">
            <input
              type="checkbox"
              checked={autoUploadEnabled}
              onChange={(e) => onToggleAutoUpload(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-white/20 bg-black/40 accent-white"
            />
            <span>{dict.multilink.autoUploadToggle}</span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                disabled={isRunning}
                onClick={onClearItems}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-[#8E8E93] transition-colors hover:border-white/25 hover:text-[#F5F5F7] disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5 stroke-[1.75]" />
                {dict.multilink.clear}
              </button>
            )}

            <button
              type="button"
              disabled={detectedUrls.length === 0 || isRunning}
              onClick={() => onStartPipeline(detectedUrls)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#070709] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {isRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.75]" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current stroke-[1.75]" />
              )}
              {isRunning
                ? dict.multilink.running
                : autoUploadEnabled
                  ? dict.multilink.processAndUpload
                  : dict.multilink.processOnly}
            </button>
          </div>
        </div>
      </SpotlightCard>

      {/* Live Results Table */}
      <SpotlightCard className="gsap-stagger-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-[#F5F5F7]">
            {dict.multilink.liveResultsTitle}
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            {failedCount > 0 && (
              <button
                type="button"
                disabled={isRunning}
                onClick={onRetryFailed}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/25 bg-red-400/10 px-3.5 py-1.5 text-xs font-medium text-red-200 transition-colors hover:border-red-400/45 hover:bg-red-400/20 disabled:opacity-40"
              >
                <RefreshCw className="h-3.5 w-3.5 stroke-[1.75]" />
                <span>
                  {dict.multilink.retryFailed} ({failedCount})
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={
                !hasApiKey ||
                completedUploads.length === 0 ||
                isCheckingModeration
              }
              onClick={() =>
                onCheckModeration(
                  completedUploads
                    .map((i) => i.assetId)
                    .filter((id): id is string => Boolean(id))
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-white/30 disabled:opacity-40"
            >
              {isCheckingModeration ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.75]" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 stroke-[1.75]" />
              )}
              {isCheckingModeration
                ? dict.moderation.checking
                : dict.moderation.checkButton}
            </button>

            <button
              type="button"
              disabled={completedUploads.length === 0}
              onClick={handleCopyAllResults}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-white/30 disabled:opacity-40"
            >
              {copiedKey === "all_results" ? (
                <Check className="h-3.5 w-3.5 stroke-[1.75]" />
              ) : (
                <Copy className="h-3.5 w-3.5 stroke-[1.75]" />
              )}
              {copiedKey === "all_results"
                ? dict.multilink.copiedAll
                : dict.multilink.copyAllResults}
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-black/20 py-10 text-center text-xs text-[#8E8E93]">
            {dict.multilink.emptyResults}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-medium uppercase tracking-wider text-[#8E8E93]">
                  <th className="py-3 pr-3">
                    {dict.multilink.columns.platform}
                  </th>
                  <th className="px-3 py-3">{dict.multilink.columns.title}</th>
                  <th className="px-3 py-3">{dict.multilink.columns.status}</th>
                  <th className="px-3 py-3">
                    {dict.multilink.columns.assetId}
                  </th>
                  <th className="px-3 py-3">
                    {dict.multilink.columns.playback}
                  </th>
                  <th className="py-3 pl-3 text-right">
                    {dict.multilink.columns.actions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {items.map((item) => (
                  <MultiLinkResultRow
                    key={item.id}
                    item={item}
                    dict={dict}
                    isRunning={isRunning}
                    copiedKey={copiedKey}
                    onCopyText={copyText}
                    onUpdateTitle={onUpdateTitle}
                    onRetryItem={onRetryItem}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SpotlightCard>

      {/* Auto-Upload Summary Panel */}
      {completedUploads.length > 0 && (
        <SpotlightCard className="border-l-2 border-l-[#22C55E]/70 p-5 sm:p-6">
          {/* A. Summary Header */}
          <div className="border-b border-white/10 pb-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[#22C55E]/85 stroke-[1.75]" />
              <h3 className="tabular-nums text-sm font-semibold text-[#F5F5F7]">
                {dict.multilink.summary.headerPrefix} ({completedUploads.length}{" "}
                {dict.multilink.summary.tracksUnit})
              </h3>
            </div>

            <div className="tabular-nums mt-2 space-y-1 text-xs text-[#8E8E93]">
              <p>
                {dict.multilink.summary.completedIn}{" "}
                <span className="text-[#F5F5F7]">
                  {elapsedSeconds !== null ? elapsedSeconds.toFixed(1) : "0.0"}
                </span>{" "}
                {dict.multilink.summary.seconds} |{" "}
                {dict.multilink.summary.target}:{" "}
                <span className="text-[#F5F5F7]">
                  {targetTypeLabel}: {targetDisplayName} ({ownerId || "--"})
                </span>
                {discordUser && (
                  <>
                    {" "}| Uploaded by:{" "}
                    <span className="font-mono text-[#F5F5F7]">
                      {discordUser.username}
                    </span>
                  </>
                )}
              </p>
              <p>
                {dict.multilink.summary.speedLabel}:{" "}
                <span className="text-[#F5F5F7]">
                  {config.speed}x (PlaybackSpeed=
                  {completedUploads[0]?.appliedPlaybackSpeed})
                </span>{" "}
                | {dict.multilink.summary.formatLabel}:{" "}
                <span className="text-[#F5F5F7]">
                  {completedUploads[0]?.appliedFormat}
                </span>
              </p>
            </div>
          </div>

          {/* B. Uploaded Asset IDs List */}
          <div className="mt-4 space-y-2">
            {completedUploads.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-black/25 px-3.5 py-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-[#F5F5F7]">
                    {item.title}
                  </span>
                  <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-[#8E8E93]">
                    Audio
                  </span>
                  <ModerationBadge
                    dict={dict}
                    status={item.moderationStatus}
                    reason={item.moderationReason}
                  />
                  <span className="text-[#8E8E93]">-&gt;</span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `summary_${item.id}`,
                        `rbxassetid://${item.assetId}`
                      )
                    }
                    className="tabular-nums inline-flex items-center gap-1.5 rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-xs text-[#F5F5F7] transition-colors hover:border-white/30"
                    title={dict.multilink.copyId}
                  >
                    <span>rbxassetid://{item.assetId}</span>
                    {copiedKey === `summary_${item.id}` ? (
                      <Check className="h-3 w-3 text-[#22C55E] stroke-[1.75]" />
                    ) : (
                      <Copy className="h-3 w-3 text-[#8E8E93] stroke-[1.75]" />
                    )}
                  </button>
                </div>

                <a
                  href={`https://create.roblox.com/store/asset/${item.assetId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[#8E8E93] transition-colors hover:text-[#F5F5F7]"
                >
                  <span>{dict.multilink.summary.storeLink}</span>
                  <ExternalLink className="h-3 w-3 stroke-[1.75]" />
                </a>
              </div>
            ))}
          </div>

          {/* C. Bulk Copy Raw IDs Block */}
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-[#8E8E93]">
                {dict.multilink.summary.bulkIdsTitle}
              </span>
              <button
                type="button"
                onClick={() => copyText("bulk_raw_ids", bulkRawIds)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#F5F5F7] hover:border-white/25"
              >
                {copiedKey === "bulk_raw_ids" ? (
                  <Check className="h-3 w-3 stroke-[1.75]" />
                ) : (
                  <Copy className="h-3 w-3 stroke-[1.75]" />
                )}
                {copiedKey === "bulk_raw_ids"
                  ? dict.multilink.copied
                  : dict.multilink.summary.copyBulkIds}
              </button>
            </div>
            <pre className="tabular-nums overflow-x-auto rounded-xl border border-white/10 bg-[#050507] p-3.5 font-mono text-xs leading-relaxed text-[#F5F5F7]">
              <code>{bulkRawIds}</code>
            </pre>
          </div>
        </SpotlightCard>
      )}

      {/* Support & QRIS CVA STUDIO */}
      <SupportQrisCard />
    </div>
  );
}
