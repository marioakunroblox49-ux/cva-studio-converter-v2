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
  const [copied, setCopied] = useState(false);

  const exportTracks = useMemo(() => {
    return includeUnuploaded ? tracks : tracks.filter((t) => Boolean(t.assetId));
  }, [tracks, includeUnuploaded]);

  const code = useMemo(() => {
    if (format === "luau") {
      return generateLuauModule(tracks, includeUnuploaded);
    }
    if (format === "json") {
      return generateJsonExport(exportTracks);
    }
    return generateCsvExport(exportTracks);
  }, [format, tracks, exportTracks, includeUnuploaded]);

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

      <label className="mb-4 inline-flex cursor-pointer items-center gap-2.5 text-xs text-[#8E8E93]">
        <input
          type="checkbox"
          checked={includeUnuploaded}
          onChange={(e) => setIncludeUnuploaded(e.target.checked)}
          className="h-3.5 w-3.5 rounded border-white/20 bg-black/40 accent-white"
        />
        <span>{dict.export.includeUnuploaded}</span>
      </label>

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
