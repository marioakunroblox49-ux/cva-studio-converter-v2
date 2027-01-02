"use client";

import React, { useMemo, useState } from "react";
import { Check, Code2, Copy, Download } from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import type { AudioTrackItem } from "@/types/audio";
import type { Dictionary } from "@/lib/i18n";
import {
  generateCsvExport,
  generateJsonExport,
  generateLuauModule,
} from "@/lib/audio-utils";

interface ExportLuauPanelProps {
  dict: Dictionary;
  tracks: AudioTrackItem[];
}

type ExportFormat = "luau" | "json" | "csv";

export function ExportLuauPanel({ dict, tracks }: ExportLuauPanelProps) {
  const [format, setFormat] = useState<ExportFormat>("luau");
  const [includeUnuploaded, setIncludeUnuploaded] = useState(false);
  const [onlyActive, setOnlyActive] = useState(true);
  const [copied, setCopied] = useState(false);

  const moderatedCount = useMemo(
    () =>
      tracks.filter((t) => t.moderationStatus === "Moderated / Removed").length,
    [tracks]
  );

  const eligibleTracks = useMemo(() => {
    if (!onlyActive) return tracks;
    return tracks.filter(
      (t) => t.moderationStatus !== "Moderated / Removed"
    );
  }, [tracks, onlyActive]);

  const exportTracks = useMemo(() => {
    return includeUnuploaded
      ? eligibleTracks
      : eligibleTracks.filter((t) => Boolean(t.assetId));
  }, [eligibleTracks, includeUnuploaded]);

  const code = useMemo(() => {
    if (format === "luau") {
      return generateLuauModule(eligibleTracks, includeUnuploaded);
    }
    if (format === "json") {
      return generateJsonExport(exportTracks);
    }
    return generateCsvExport(exportTracks);
  }, [format, eligibleTracks, exportTracks, includeUnuploaded]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const ext = format === "luau" ? "luau" : format === "json" ? "json" : "csv";
    const mime =
      format === "json"
        ? "application/json"
        : format === "csv"
          ? "text/csv"
          : "text/plain";
    const blob = new Blob([code], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CVA_AudioPlaylist.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <SpotlightCard className="p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
            <h3 className="text-sm font-semibold text-[#F5F5F7]">
              {dict.export.title}
            </h3>
          </div>
          <p className="mt-1 text-xs text-[#8E8E93]">{dict.export.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-white/10 bg-black/30 p-1 text-xs">
            {(["luau", "json", "csv"] as ExportFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormat(fmt)}
                className={`rounded-lg px-3 py-1 font-medium transition-colors ${
                  format === fmt
                    ? "bg-[#FFFFFF] text-[#070709]"
                    : "text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                {dict.export.formats[fmt]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-white/30"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 stroke-[1.75]" />
            ) : (
              <Copy className="h-3.5 w-3.5 stroke-[1.75]" />
            )}
            {copied ? dict.export.copied : dict.export.copyCode}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#070709] transition-opacity hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5 stroke-[1.75]" />
            {dict.export.downloadFile}
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-[#8E8E93]">
        <label className="inline-flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={onlyActive}
            onChange={(e) => setOnlyActive(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-white/20 bg-black/40 accent-white"
          />
          <span>Hanya ekspor audio Aktif (lewati lagu kena moderasi)</span>
        </label>

        {onlyActive && moderatedCount > 0 && (
          <span className="tabular-nums rounded-full border border-red-400/20 bg-red-400/10 px-2.5 py-0.5 text-[11px] text-red-300">
            {moderatedCount} audio kena moderasi dilewati
          </span>
        )}

        <label className="inline-flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={includeUnuploaded}
            onChange={(e) => setIncludeUnuploaded(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-white/20 bg-black/40 accent-white"
          />
          <span>{dict.export.includeUnuploaded}</span>
        </label>
      </div>

      {exportTracks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-black/20 py-10 text-center text-xs text-[#8E8E93]">
          {dict.export.emptyNotice}
        </div>
      ) : (
        <pre className="tabular-nums max-h-[460px] overflow-auto rounded-xl border border-white/10 bg-[#050507] p-4 font-mono text-xs leading-relaxed text-[#F5F5F7]">
          <code>{code}</code>
        </pre>
      )}
    </SpotlightCard>
  );
}
