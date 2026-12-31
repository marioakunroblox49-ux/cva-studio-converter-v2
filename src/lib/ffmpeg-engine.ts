"use client";

import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";
import JSZip from "jszip";
import type {
  AudioTrackItem,
  OutputBitrate,
  OutputFormat,
  PitchMode,
} from "@/types/audio";

let ffmpegInstance: FFmpeg | null = null;
let ffmpegLoadPromise: Promise<FFmpeg> | null = null;

const CORE_BASE_URL = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd";

export async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance && ffmpegInstance.loaded) {
    return ffmpegInstance;
  }

  if (ffmpegLoadPromise) {
    return ffmpegLoadPromise;
  }

  ffmpegLoadPromise = (async () => {
    const ffmpeg = new FFmpeg();
    const coreURL = await toBlobURL(
      `${CORE_BASE_URL}/ffmpeg-core.js`,
      "text/javascript"
    );
    const wasmURL = await toBlobURL(
      `${CORE_BASE_URL}/ffmpeg-core.wasm`,
      "application/wasm"
    );

    await ffmpeg.load({ coreURL, wasmURL });
    ffmpegInstance = ffmpeg;
    return ffmpeg;
  })().catch((err) => {
    ffmpegLoadPromise = null;
    throw err;
  });

  return ffmpegLoadPromise;
}

/**
 * Builds the FFmpeg audio filter string.
 * - Classic Speed-Up: normalizes to 44100Hz, shifts sample rate by speed, then resamples back to 44100Hz.
 * - Preserve Pitch: chains atempo filters (each <= 2.0) to support 1.0x - 3.0x safely.
 */
export function buildAudioFilter(speed: number, pitchMode: PitchMode): string {
  const clamped = Math.min(3.0, Math.max(1.0, speed));

  if (pitchMode === "classic") {
    const targetRate = Math.round(44100 * clamped);
    return `aresample=44100,asetrate=${targetRate},aresample=44100`;
  }

  // Preserve pitch using atempo (valid range per filter: 0.5 to 2.0)
  if (clamped <= 2.0) {
    return `atempo=${clamped.toFixed(4)}`;
  }
  const secondStage = clamped / 2.0;
  return `atempo=2.0,atempo=${secondStage.toFixed(4)}`;
}

export interface ConvertAudioParams {
  file: File;
  speed: number;
  format: OutputFormat;
  bitrate: OutputBitrate;
  pitchMode: PitchMode;
  onProgress?: (progressPercent: number) => void;
}

export interface ConvertAudioResult {
  blob: Blob;
  url: string;
  fileName: string;
  duration: number | null;
}

function getSafeExtension(fileName: string): string {
  const match = fileName.toLowerCase().match(/\.([a-z0-9]+)$/);
  return match ? match[1] : "mp3";
}

function sanitizeBaseName(name: string): string {
  return name
    .replace(/\.[^/.]+$/, "")
    .replace(/[^a-zA-Z0-9_\-\s]/g, "_")
    .trim() || "audio";
}

export async function convertAudioTrack(
  params: ConvertAudioParams
): Promise<ConvertAudioResult> {
  const { file, speed, format, bitrate, pitchMode, onProgress } = params;
  const ffmpeg = await getFFmpeg();

  const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const inputExt = getSafeExtension(file.name);
  const inputName = `in_${uid}.${inputExt}`;
  const outExt = format === "OGG" ? "ogg" : "mp3";
  const outputName = `out_${uid}.${outExt}`;
  const codec = format === "OGG" ? "libvorbis" : "libmp3lame";
  const mimeType = format === "OGG" ? "audio/ogg" : "audio/mpeg";

  const progressHandler = ({ progress }: { progress: number }) => {
    if (onProgress) {
      const pct = Math.min(99, Math.max(1, Math.round(progress * 100)));
      onProgress(pct);
    }
  };

  ffmpeg.on("progress", progressHandler);

  try {
    const fileData = await fetchFile(file);
    await ffmpeg.writeFile(inputName, fileData);

    const filter = buildAudioFilter(speed, pitchMode);
    const args = [
      "-i",
      inputName,
      "-vn",
      "-af",
      filter,
      "-c:a",
      codec,
      "-b:a",
      `${bitrate}k`,
      "-y",
      outputName,
    ];

    const exitCode = await ffmpeg.exec(args);
    if (exitCode !== 0) {
      throw new Error(`FFmpeg exited with code ${exitCode}`);
    }

    const rawOutput = await ffmpeg.readFile(outputName);
    const uint8 =
      rawOutput instanceof Uint8Array
        ? new Uint8Array(rawOutput)
        : new TextEncoder().encode(String(rawOutput));

    const blob = new Blob([uint8.buffer], { type: mimeType });
    const url = URL.createObjectURL(blob);

    const base = sanitizeBaseName(file.name);
    const finalFileName = `${base}_${speed}x.${outExt}`;

    const duration = await readBlobDuration(url);
    onProgress?.(100);

    return {
      blob,
      url,
      fileName: finalFileName,
      duration,
    };
  } finally {
    ffmpeg.off("progress", progressHandler);
    try {
      await ffmpeg.deleteFile(inputName);
    } catch {
      // ignore cleanup error
    }
    try {
      await ffmpeg.deleteFile(outputName);
    } catch {
      // ignore cleanup error
    }
  }
}

function readBlobDuration(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      resolve(Number.isFinite(audio.duration) ? audio.duration : null);
    };
    audio.onerror = () => resolve(null);
    audio.src = url;
  });
}

export async function buildZipArchive(tracks: AudioTrackItem[]): Promise<Blob> {
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const track of tracks) {
    if (track.processingStatus !== "done" || !track.outputBlob) continue;
    const ext = track.appliedFormat === "OGG" ? "ogg" : "mp3";
    const base = sanitizeBaseName(track.title || track.originalName);
    let candidate = `${base}_${track.appliedSpeed}x.${ext}`;

    const count = usedNames.get(candidate) ?? 0;
    if (count > 0) {
      candidate = `${base}_${track.appliedSpeed}x_${count + 1}.${ext}`;
    }
    usedNames.set(candidate, count + 1);

    zip.file(candidate, track.outputBlob);
  }

  return zip.generateAsync({ type: "blob" });
}
