"use client";

import React, { useRef, useState } from "react";
import { Upload, FileAudio } from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import type { Dictionary } from "@/lib/i18n";

interface AudioDropzoneProps {
  dict: Dictionary;
  onFilesAdded: (files: File[]) => void;
}

const ACCEPTED_EXT = /\.(mp3|wav|ogg|m4a)$/i;

export function AudioDropzone({ dict, onFilesAdded }: AudioDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const valid = Array.from(fileList).filter(
      (f) => ACCEPTED_EXT.test(f.name) || f.type.startsWith("audio/")
    );
    if (valid.length > 0) {
      onFilesAdded(valid);
    }
  };

  return (
    <SpotlightCard
      className={`transition-all ${
        isDragging ? "border-white/40 bg-white/[0.06]" : ""
      }`}
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className="flex cursor-pointer flex-col items-center justify-center px-6 py-10 text-center"
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".mp3,.wav,.ogg,.m4a,audio/*"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />

        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.05]">
          {isDragging ? (
            <FileAudio className="h-5 w-5 text-[#F5F5F7] stroke-[1.75]" />
          ) : (
            <Upload className="h-5 w-5 text-[#F5F5F7] stroke-[1.75]" />
          )}
        </div>

        <h2 className="text-base font-medium text-[#F5F5F7]">
          {dict.dropzone.title}
        </h2>
        <p className="mt-1 max-w-md text-xs text-[#8E8E93]">
          {dict.dropzone.subtitle}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] font-medium tracking-wide text-[#8E8E93]">
            {dict.dropzone.formats}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
            className="rounded-xl bg-[#FFFFFF] px-4 py-1.5 text-xs font-semibold text-[#070709] transition-opacity hover:opacity-90"
          >
            {dict.dropzone.browse}
          </button>
        </div>
      </div>
    </SpotlightCard>
  );
}
