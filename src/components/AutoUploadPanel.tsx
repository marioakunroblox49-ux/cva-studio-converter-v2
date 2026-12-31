"use client";

import React, { useState } from "react";
import {
  CloudUpload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Copy,
  Check,
  RefreshCw,
  ShieldCheck,
  Settings,
} from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import { ModerationBadge } from "./ModerationBadge";
import type { AudioTrackItem, RobloxSettings } from "@/types/audio";
import type { Dictionary } from "@/lib/i18n";

interface AutoUploadPanelProps {
  dict: Dictionary;
  tracks: AudioTrackItem[];
  settings: RobloxSettings;
  descriptionTemplate: string;
  isUploading: boolean;
  isCheckingModeration: boolean;
  onStartUpload: () => void;
  onRetryOne: (id: string) => void;
  onCheckModeration: (assetIds: string[]) => void;
  onGoToSettings: () => void;
}

export function AutoUploadPanel({
  dict,
  tracks,
  settings,
  descriptionTemplate,
  isUploading,
  isCheckingModeration,
  onStartUpload,
  onRetryOne,
  onCheckModeration,
  onGoToSettings,
}: AutoUploadPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const processedTracks = tracks.filter((t) => t.processingStatus === "done");
  const uploadedTracks = processedTracks.filter((t) => t.uploadStatus === "done");

  const hasApiKey = Boolean(settings.apiKey.trim());
  const hasOwnerId =
    settings.ownerType === "group"
      ? Boolean(settings.groupId.trim())
      : Boolean(settings.userId.trim());

  const canUpload =
    hasApiKey && hasOwnerId && processedTracks.length > 0 && !isUploading;

  const copyAssetId = async (id: string, assetId: string) => {
    await navigator.clipboard.writeText(`rbxassetid://${assetId}`);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const renderUploadStatus = (track: AudioTrackItem) => {
    switch (track.uploadStatus) {
      case "idle":
        return (
          <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[11px] text-[#8E8E93]">
            {dict.upload.status.idle}
          </span>
        );
      case "uploading":
      case "polling":
        return (
          <div className="min-w-[120px]">
            <div className="flex items-center justify-between text-[11px] text-[#F5F5F7]">
              <span className="inline-flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin stroke-[1.75]" />
                {track.uploadStatus === "uploading"
                  ? dict.upload.status.uploading
                  : dict.upload.status.polling}
              </span>
              <span className="tabular-nums">{track.uploadProgress}%</span>
            </div>
            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-white transition-all duration-200"
                style={{ width: `${track.uploadProgress}%` }}
              />
            </div>
          </div>
        );
      case "done":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-0.5 text-[11px] text-emerald-300/90">
            <CheckCircle2 className="h-3 w-3 stroke-[1.75]" />
            {dict.upload.status.done}
          </span>
        );
      case "error":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/20 bg-red-400/10 px-2.5 py-0.5 text-[11px] text-red-300/90">
            <AlertCircle className="h-3 w-3 stroke-[1.75]" />
            {dict.upload.status.error}
          </span>
        );
    }
  };

  return (
    <SpotlightCard className="p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#F5F5F7]">
            {dict.upload.title}
          </h3>
          <p className="mt-1 text-xs text-[#8E8E93]">{dict.upload.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="tabular-nums rounded-xl border border-white/10 bg-black/30 px-3 py-1.5 text-xs text-[#8E8E93]">
            {dict.upload.readyCount}:{" "}
            <span className="font-semibold text-[#F5F5F7]">
              {processedTracks.length}
            </span>
            <span className="mx-2 text-white/20">|</span>
            {dict.upload.uploadedCount}:{" "}
            <span className="font-semibold text-emerald-300/90">
              {uploadedTracks.length}
            </span>
          </div>

          <button
            type="button"
            disabled={
              !hasApiKey ||
              uploadedTracks.length === 0 ||
              isCheckingModeration
            }
            onClick={() =>
              onCheckModeration(
                uploadedTracks
                  .map((t) => t.assetId)
                  .filter((id): id is string => Boolean(id))
              )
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
              : dict.moderation.checkButton}
          </button>

          <button
            type="button"
            disabled={!canUpload}
            onClick={onStartUpload}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#070709] transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {isUploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.75]" />
            ) : (
              <CloudUpload className="h-3.5 w-3.5 stroke-[1.75]" />
            )}
            {isUploading ? dict.upload.uploading : dict.upload.startUpload}
          </button>
        </div>
      </div>

      {(!hasApiKey || !hasOwnerId) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-xs text-red-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 stroke-[1.75]" />
            <span>
              {!hasApiKey ? dict.upload.missingApiKey : dict.upload.missingOwnerId}
            </span>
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

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-black/25 px-4 py-2.5 text-[11px] text-[#8E8E93]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-3.5 w-3.5 text-[#F5F5F7] stroke-[1.75]" />
          <span>{dict.upload.rateLimitInfo}</span>
        </div>
        <span className="tabular-nums font-mono text-[#F5F5F7]">
          Concurrency: {settings.concurrency} | Delay: {settings.delayMs} ms
        </span>
      </div>

      {processedTracks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-black/20 py-12 text-center text-xs text-[#8E8E93]">
          {dict.upload.noProcessedFiles}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-medium uppercase tracking-wider text-[#8E8E93]">
                <th className="py-3 pr-3">{dict.upload.columns.track}</th>
                <th className="px-3 py-3">{dict.upload.columns.description}</th>
                <th className="px-3 py-3">{dict.upload.columns.status}</th>
                <th className="px-3 py-3">{dict.upload.columns.assetId}</th>
                <th className="py-3 pl-3 text-right">
                  {dict.upload.columns.action}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {processedTracks.map((track) => (
                <tr key={track.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-3 font-medium text-[#F5F5F7]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{track.title}</span>
                      {track.assetId && (
                        <ModerationBadge
                          dict={dict}
                          status={track.moderationStatus}
                          reason={track.moderationReason}
                        />
                      )}
                    </div>
                  </td>
                  <td className="max-w-[280px] truncate px-3 py-3 font-mono text-[11px] text-[#8E8E93]">
                    {descriptionTemplate}
                  </td>
                  <td className="px-3 py-3">
                    {renderUploadStatus(track)}
                    {track.rateLimitNotice && (
                      <div className="mt-1 max-w-[220px] text-[10px] text-[#8E8E93]">
                        {track.rateLimitNotice}
                      </div>
                    )}
                    {track.uploadError && (
                      <div className="mt-1 max-w-[220px] text-[10px] text-red-300/90">
                        {track.uploadError}
                      </div>
                    )}
                  </td>
                  <td className="tabular-nums px-3 py-3 font-mono text-xs text-[#F5F5F7]">
                    {track.assetId ? `rbxassetid://${track.assetId}` : "--"}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {track.assetId && (
                        <button
                          type="button"
                          onClick={() => copyAssetId(track.id, track.assetId!)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#F5F5F7] hover:border-white/25"
                        >
                          {copiedId === track.id ? (
                            <Check className="h-3 w-3 stroke-[1.75]" />
                          ) : (
                            <Copy className="h-3 w-3 stroke-[1.75]" />
                          )}
                          {copiedId === track.id
                            ? dict.upload.copied
                            : dict.upload.copyId}
                        </button>
                      )}

                      {track.uploadStatus === "error" && (
                        <button
                          type="button"
                          disabled={isUploading || !hasApiKey || !hasOwnerId}
                          onClick={() => onRetryOne(track.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] text-[#F5F5F7] hover:border-white/30 disabled:opacity-40"
                        >
                          <RefreshCw className="h-3 w-3 stroke-[1.75]" />
                          {dict.upload.retryOne}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SpotlightCard>
  );
}
