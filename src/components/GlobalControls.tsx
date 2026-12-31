"use client";

import React from "react";
import { Lock, RotateCcw, Sliders, FileText } from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import type {
  ConversionConfig,
  OutputBitrate,
  OutputFormat,
  PitchMode,
} from "@/types/audio";
import {
  buildDescriptionTemplate,
  formatPlaybackSpeed,
  formatSpeedLabel,
  getDefaultConfig,
} from "@/lib/audio-utils";
import type { Dictionary } from "@/lib/i18n";

interface GlobalControlsProps {
  dict: Dictionary;
  config: ConversionConfig;
  onChange: (next: ConversionConfig) => void;
}

const FORMAT_PRESETS: {
  label: string;
  format: OutputFormat;
  bitrate: OutputBitrate;
}[] = [
  { label: "OGG 256 kbps (Default)", format: "OGG", bitrate: 256 },
  { label: "OGG 192 kbps", format: "OGG", bitrate: 192 },
  { label: "MP3 256 kbps", format: "MP3", bitrate: 256 },
  { label: "MP3 192 kbps", format: "MP3", bitrate: 192 },
];

export function GlobalControls({
  dict,
  config,
  onChange,
}: GlobalControlsProps) {
  const playbackSpeed = formatPlaybackSpeed(config.speed);

  const updateSpeed = (newSpeed: number) => {
    const clamped = Math.min(3.0, Math.max(1.0, Number(newSpeed.toFixed(2))));
    onChange({
      ...config,
      speed: clamped,
      descriptionTemplate: buildDescriptionTemplate(
        clamped,
        config.format,
        config.bitrate
      ),
    });
  };

  const updateFormat = (format: OutputFormat, bitrate: OutputBitrate) => {
    onChange({
      ...config,
      format,
      bitrate,
      descriptionTemplate: buildDescriptionTemplate(config.speed, format, bitrate),
    });
  };

  const updatePitchMode = (pitchMode: PitchMode) => {
    onChange({ ...config, pitchMode });
  };

  return (
    <SpotlightCard className="p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Sliders className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
          <h3 className="text-sm font-semibold text-[#F5F5F7]">
            {dict.controls.title}
          </h3>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-medium text-[#8E8E93]">
            <Lock className="h-3 w-3 stroke-[1.75]" />
            {dict.controls.lockedPreset}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onChange(getDefaultConfig())}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-white/25 hover:bg-white/[0.08]"
        >
          <RotateCcw className="h-3.5 w-3.5 stroke-[1.75]" />
          {dict.controls.resetDefault}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Speed & PlaybackSpeed */}
        <div className="rounded-xl border border-white/8 bg-black/25 p-4">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-[#8E8E93]">
              {dict.controls.speedMultiplier}
            </label>
            <span className="tabular-nums text-sm font-semibold text-[#F5F5F7]">
              {formatSpeedLabel(config.speed)}x
            </span>
          </div>

          <input
            type="range"
            min={1.0}
            max={3.0}
            step={0.05}
            value={config.speed}
            onChange={(e) => updateSpeed(parseFloat(e.target.value))}
            className="mt-3 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-white"
          />

          <div className="mt-3 flex items-center justify-between border-t border-white/8 pt-3">
            <span className="text-xs text-[#8E8E93]">
              {dict.controls.playbackSpeed}
            </span>
            <span className="tabular-nums rounded-md border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-xs font-semibold text-[#F5F5F7]">
              {playbackSpeed}
            </span>
          </div>
        </div>

        {/* Format & Bitrate */}
        <div className="rounded-xl border border-white/8 bg-black/25 p-4">
          <label className="block text-xs font-medium text-[#8E8E93]">
            {dict.controls.outputFormat}
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {FORMAT_PRESETS.map((preset) => {
              const active =
                config.format === preset.format &&
                config.bitrate === preset.bitrate;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => updateFormat(preset.format, preset.bitrate)}
                  className={`tabular-nums rounded-lg border px-2.5 py-2 text-left text-[11px] font-medium transition-all ${
                    active
                      ? "border-white bg-[#FFFFFF] text-[#070709]"
                      : "border-white/10 bg-white/[0.02] text-[#8E8E93] hover:border-white/25 hover:text-[#F5F5F7]"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pitch Mode */}
        <div className="rounded-xl border border-white/8 bg-black/25 p-4">
          <label className="block text-xs font-medium text-[#8E8E93]">
            {dict.controls.pitchMode}
          </label>
          <div className="mt-3 space-y-2">
            <button
              type="button"
              onClick={() => updatePitchMode("classic")}
              className={`w-full rounded-lg border p-2.5 text-left transition-all ${
                config.pitchMode === "classic"
                  ? "border-white/40 bg-white/10 text-[#F5F5F7]"
                  : "border-white/8 bg-transparent text-[#8E8E93] hover:border-white/20"
              }`}
            >
              <div className="text-xs font-medium text-[#F5F5F7]">
                {dict.controls.pitchClassic}
              </div>
              <div className="mt-0.5 text-[11px] text-[#8E8E93]">
                {dict.controls.pitchClassicDesc}
              </div>
            </button>

            <button
              type="button"
              onClick={() => updatePitchMode("preserve")}
              className={`w-full rounded-lg border p-2.5 text-left transition-all ${
                config.pitchMode === "preserve"
                  ? "border-white/40 bg-white/10 text-[#F5F5F7]"
                  : "border-white/8 bg-transparent text-[#8E8E93] hover:border-white/20"
              }`}
            >
              <div className="text-xs font-medium text-[#F5F5F7]">
                {dict.controls.pitchPreserve}
              </div>
              <div className="mt-0.5 text-[11px] text-[#8E8E93]">
                {dict.controls.pitchPreserveDesc}
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Dynamic Description Template */}
      <div className="mt-4 rounded-xl border border-white/8 bg-black/25 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="h-3.5 w-3.5 text-[#8E8E93] stroke-[1.75]" />
            <label className="text-xs font-medium text-[#F5F5F7]">
              {dict.controls.descriptionTemplate}
            </label>
          </div>
          <span className="text-[11px] text-[#8E8E93]">
            {dict.controls.descriptionHint}
          </span>
        </div>
        <input
          type="text"
          value={config.descriptionTemplate}
          onChange={(e) =>
            onChange({ ...config, descriptionTemplate: e.target.value })
          }
          className="tabular-nums w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-[#F5F5F7] outline-none transition-colors focus:border-white/30"
        />
      </div>
    </SpotlightCard>
  );
}
