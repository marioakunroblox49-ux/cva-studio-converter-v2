"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Play,
  Square,
  Download,
  Trash2,
  Loader2,
  Archive,
  PlayCircle,
  CheckCircle2,
  AlertCircle,
  Clock,
  RefreshCw,
} from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import type { AudioTrackItem } from "@/types/audio";
import type { Dictionary } from "@/lib/i18n";
import { formatBytes, formatDuration } from "@/lib/audio-utils";

interface QueueTableProps {
  dict: Dictionary;
  tracks: AudioTrackItem[];
  isProcessingAll: boolean;
  isZipping: boolean;
  onUpdateTitle: (id: string, title: string) => void;
  onRemoveTrack: (id: string) => void;
  onClearAll: () => void;
  onProcessAll: () => void;
  onProcessOne: (id: string) => void;
  onDownloadZip: () => void;
}

export function QueueTable({
  dict,
  tracks,
  isProcessingAll,
  isZipping,
  onUpdateTitle,
  onRemoveTrack,
  onClearAll,
  onProcessAll,
  onProcessOne,
  onDownloadZip,
}: QueueTableProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const togglePreview = (track: AudioTrackItem) => {
    const sourceUrl = track.outputUrl ?? URL.createObjectURL(track.file);

    if (playingId === track.id && audioRef.current) {
      audioRef.current.pause();
      setPlayingId(null);
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
    }

    const audio = new Audio(sourceUrl);
    audioRef.current = audio;
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => setPlayingId(null);
    void audio.play();
    setPlayingId(track.id);
  };

  const doneCount = tracks.filter((t) => t.processingStatus === "done").length;
  const globalPercent =
    tracks.length === 0
      ? 0
      : Math.round(
          tracks.reduce((acc, t) => acc + t.processingProgress, 0) /
            tracks.length
        );

  const renderStatus = (track: AudioTrackItem) => {
    switch (track.processingStatus) {
      case "pending":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[11px] text-[#8E8E93]">
            <Clock className="h-3 w-3 stroke-[1.75]" />
            {dict.queue.status.pending}
          </span>
        );
      case "processing":
        return (
          <div className="min-w-[110px]">
            <div className="flex items-center justify-between text-[11px] text-[#F5F5F7]">
              <span className="inline-flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin stroke-[1.75]" />
                {dict.queue.status.processing}
              </span>
              <span className="tabular-nums">{track.processingProgress}%</span>
            </div>
            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-white transition-all duration-200"
                style={{ width: `${track.processingProgress}%` }}
              />
            </div>
          </div>
        );
      case "done":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-0.5 text-[11px] text-emerald-300/90">
            <CheckCircle2 className="h-3 w-3 stroke-[1.75]" />
            {dict.queue.status.done}
          </span>
        );
      case "error":
        return (
          <span
            title={track.processingError ?? undefined}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-400/20 bg-red-400/10 px-2.5 py-0.5 text-[11px] text-red-300/90"
          >
            <AlertCircle className="h-3 w-3 stroke-[1.75]" />
            {dict.queue.status.error}
          </span>
        );
    }
  };

  return (
    <SpotlightCard className="p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#F5F5F7]">
            {dict.queue.title}
          </h3>
          {tracks.length > 0 && (
            <p className="tabular-nums mt-0.5 text-xs text-[#8E8E93]">
              {doneCount} / {tracks.length} {dict.queue.status.done}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tracks.length > 0 && (
            <button
              type="button"
              disabled={isProcessingAll}
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-[#8E8E93] transition-colors hover:border-white/25 hover:text-[#F5F5F7] disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5 stroke-[1.75]" />
              {dict.queue.clearAll}
            </button>
          )}

          <button
            type="button"
            disabled={doneCount === 0 || isZipping}
            onClick={onDownloadZip}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-white/30 hover:bg-white/[0.1] disabled:opacity-40"
          >
            {isZipping ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.75]" />
            ) : (
              <Archive className="h-3.5 w-3.5 stroke-[1.75]" />
            )}
            {isZipping ? dict.queue.zipping : dict.queue.downloadZip}
          </button>

          <button
            type="button"
            disabled={tracks.length === 0 || isProcessingAll}
            onClick={onProcessAll}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#070709] transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {isProcessingAll ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.75]" />
            ) : (
              <PlayCircle className="h-3.5 w-3.5 stroke-[1.75]" />
            )}
            {isProcessingAll ? dict.queue.processing : dict.queue.processAll}
          </button>
        </div>
      </div>

      {tracks.length > 0 && (isProcessingAll || doneCount > 0) && (
        <div className="mb-4 rounded-xl border border-white/8 bg-black/25 px-4 py-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#8E8E93]">{dict.queue.globalProgress}</span>
            <span className="tabular-nums font-semibold text-[#F5F5F7]">
              {globalPercent}%
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-white transition-all duration-300"
              style={{ width: `${globalPercent}%` }}
            />
          </div>
        </div>
      )}

      {tracks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-black/20 py-12 text-center text-xs text-[#8E8E93]">
          {dict.queue.empty}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-medium uppercase tracking-wider text-[#8E8E93]">
                <th className="py-3 pr-3">{dict.queue.columns.track}</th>
                <th className="px-3 py-3">{dict.queue.columns.duration}</th>
                <th className="px-3 py-3">{dict.queue.columns.speed}</th>
                <th className="px-3 py-3">{dict.queue.columns.playback}</th>
                <th className="px-3 py-3">{dict.queue.columns.output}</th>
                <th className="px-3 py-3">{dict.queue.columns.status}</th>
                <th className="px-3 py-3 text-center">
                  {dict.queue.columns.preview}
                </th>
                <th className="py-3 pl-3 text-right">
                  {dict.queue.columns.actions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {tracks.map((track) => (
                <tr
                  key={track.id}
                  className="group transition-colors hover:bg-white/[0.02]"
                >
                  <td className="py-3 pr-3">
                    <input
                      type="text"
                      value={track.title}
                      onChange={(e) => onUpdateTitle(track.id, e.target.value)}
                      className="w-full max-w-[230px] rounded-lg border border-transparent bg-transparent px-2 py-1 font-medium text-[#F5F5F7] outline-none transition-colors hover:border-white/15 focus:border-white/30 focus:bg-black/30"
                    />
                    <div className="px-2 text-[10px] text-[#8E8E93]">
                      {track.originalName} ({formatBytes(track.originalSize)})
                    </div>
                  </td>

                  <td className="tabular-nums px-3 py-3 text-[#F5F5F7]">
                    <span>{formatDuration(track.originalDuration)}</span>
                    <span className="mx-1.5 text-[#8E8E93]">-&gt;</span>
                    <span className="font-medium">
                      {formatDuration(track.newDuration)}
                    </span>
                  </td>

                  <td className="tabular-nums px-3 py-3 font-medium text-[#F5F5F7]">
                    {track.appliedSpeed}x
                  </td>

                  <td className="tabular-nums px-3 py-3 font-mono text-[#F5F5F7]">
                    {track.appliedPlaybackSpeed}
                  </td>

                  <td className="tabular-nums px-3 py-3 text-[#8E8E93]">
                    <div>
                      {track.appliedFormat} {track.appliedBitrate} kbps
                    </div>
                    {track.outputSize !== null && (
                      <div className="text-[10px] text-[#8E8E93]">
                        {formatBytes(track.outputSize)}
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-3">
                    {renderStatus(track)}
                    {track.processingError && (
                      <div className="mt-1 max-w-[180px] truncate text-[10px] text-red-300/80">
                        {track.processingError}
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => togglePreview(track)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#F5F5F7] transition-colors hover:border-white/25 hover:bg-white/10"
                      title={dict.queue.columns.preview}
                    >
                      {playingId === track.id ? (
                        <Square className="h-3 w-3 fill-current stroke-[1.75]" />
                      ) : (
                        <Play className="h-3 w-3 fill-current stroke-[1.75]" />
                      )}
                    </button>
                  </td>

                  <td className="py-3 pl-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {track.processingStatus === "done" && track.outputUrl && (
                        <a
                          href={track.outputUrl}
                          download={track.outputFileName ?? "audio.ogg"}
                          title={dict.queue.downloadOne}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#F5F5F7] transition-colors hover:border-white/25 hover:bg-white/10"
                        >
                          <Download className="h-3.5 w-3.5 stroke-[1.75]" />
                        </a>
                      )}

                      <button
                        type="button"
                        disabled={
                          isProcessingAll ||
                          track.processingStatus === "processing"
                        }
                        onClick={() => onProcessOne(track.id)}
                        title={dict.queue.reprocess}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#8E8E93] transition-colors hover:border-white/25 hover:text-[#F5F5F7] disabled:opacity-40"
                      >
                        <RefreshCw className="h-3.5 w-3.5 stroke-[1.75]" />
                      </button>

                      <button
                        type="button"
                        disabled={track.processingStatus === "processing"}
                        onClick={() => onRemoveTrack(track.id)}
                        title={dict.queue.remove}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#8E8E93] transition-colors hover:border-red-400/30 hover:text-red-300 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5 stroke-[1.75]" />
                      </button>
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
