"use client";

import React, { useEffect, useState } from "react";
import { QrCode, Maximize2, Copy, Check, X } from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";

const MERCHANT_NAME = "CVA STUDIO";
const MERCHANT_NMID = "ID1026520715628";

export function SupportQrisCard() {
  const [modalOpen, setModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const handleCopyNmid = async () => {
    await navigator.clipboard.writeText(MERCHANT_NMID);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <>
      <SpotlightCard className="p-6 md:p-8">
        <div className="flex flex-col items-center gap-5 text-center">
          <div className="max-w-lg space-y-2">
            <div className="flex items-center justify-center gap-2">
              <QrCode className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
              <h3 className="text-sm font-semibold text-[#F5F5F7]">
                Dukung Pengembangan CVA STUDIO
              </h3>
            </div>

            <p className="text-xs leading-relaxed text-[#8E8E93]">
              Tools ini gratis untuk komunitas. Jika bermanfaat, kamu bisa
              mendukung biaya server dan pengembangan fitur melalui QRIS resmi
              di bawah.
            </p>

            <div className="tabular-nums font-mono text-[11px] text-[#8E8E93]">
              <span className="font-semibold text-[#F5F5F7]">
                {MERCHANT_NAME}
              </span>{" "}
              • NMID: <span className="text-[#F5F5F7]">{MERCHANT_NMID}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            title="Perbesar QRIS"
            className="w-full max-w-[300px] overflow-hidden rounded-2xl bg-white p-3 shadow-lg transition-transform hover:scale-[1.01] sm:max-w-[380px]"
          >
            <img
              src="/qris-cva-studio.jpg"
              alt="QRIS CVA STUDIO"
              className="h-auto w-full rounded-lg object-contain"
            />
          </button>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#070709] transition-opacity hover:opacity-90"
            >
              <Maximize2 className="h-3.5 w-3.5 stroke-[1.75]" />
              <span>Perbesar QRIS</span>
            </button>

            <button
              type="button"
              onClick={handleCopyNmid}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-white/30"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 stroke-[1.75]" />
              ) : (
                <Copy className="h-3.5 w-3.5 stroke-[1.75]" />
              )}
              <span>{copied ? "NMID Tersalin" : "Copy NMID"}</span>
            </button>
          </div>
        </div>
      </SpotlightCard>

      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass relative w-full max-w-sm rounded-2xl p-6 text-center"
          >
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="absolute right-4 top-4 rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-[#8E8E93] hover:border-white/25 hover:text-[#F5F5F7]"
            >
              <X className="h-4 w-4 stroke-[1.75]" />
            </button>

            <h4 className="text-sm font-semibold text-[#F5F5F7]">
              QRIS {MERCHANT_NAME}
            </h4>
            <p className="tabular-nums mt-1 font-mono text-[11px] text-[#8E8E93]">
              NMID: {MERCHANT_NMID}
            </p>

            <div className="mt-4 overflow-hidden rounded-xl bg-white p-2.5">
              <img
                src="/qris-cva-studio.jpg"
                alt="QRIS CVA STUDIO"
                className="mx-auto max-h-[360px] w-auto object-contain"
              />
            </div>

            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleCopyNmid}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-[#F5F5F7] hover:border-white/30"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 stroke-[1.75]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 stroke-[1.75]" />
                )}
                <span>{copied ? "NMID Tersalin" : "Copy NMID"}</span>
              </button>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#070709] hover:opacity-90"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
