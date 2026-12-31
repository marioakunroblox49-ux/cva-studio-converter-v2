"use client";

import React, { useState } from "react";
import {
  BookOpen,
  KeyRound,
  AudioLines,
  Link2,
  History,
  Code2,
  HelpCircle,
  ChevronDown,
  ExternalLink,
  ShieldCheck,
  Clock,
  ShieldAlert,
  Lock,
} from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import { DISCORD_INVITE_URL } from "./DiscordGate";

interface GuideSectionMeta {
  id: string;
  label: string;
  icon: React.ReactNode;
}

const SECTIONS: GuideSectionMeta[] = [
  {
    id: "guide-api",
    label: "A. Pengaturan API",
    icon: <KeyRound className="h-4 w-4 stroke-[1.75]" />,
  },
  {
    id: "guide-bulk",
    label: "B. Bulk Processor",
    icon: <AudioLines className="h-4 w-4 stroke-[1.75]" />,
  },
  {
    id: "guide-multilink",
    label: "C. Multi-Link Auto",
    icon: <Link2 className="h-4 w-4 stroke-[1.75]" />,
  },
  {
    id: "guide-history",
    label: "D. Riwayat & Moderasi",
    icon: <History className="h-4 w-4 stroke-[1.75]" />,
  },
  {
    id: "guide-export",
    label: "E. Export Luau",
    icon: <Code2 className="h-4 w-4 stroke-[1.75]" />,
  },
  {
    id: "guide-faq",
    label: "F. FAQ & Troubleshooting",
    icon: <HelpCircle className="h-4 w-4 stroke-[1.75]" />,
  },
];

export function GuidePanel() {
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    "guide-api": true,
    "guide-bulk": true,
    "guide-multilink": true,
    "guide-history": true,
    "guide-export": true,
    "guide-faq": true,
  });

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const jumpTo = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: true }));
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 40);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
      {/* Quick Jump Navigation */}
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <SpotlightCard className="p-4">
          <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-3">
            <BookOpen className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F7]">
              Navigasi Pintas
            </h2>
          </div>

          <nav className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-1">
            {SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => jumpTo(sec.id)}
                className="flex items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-left text-xs font-medium text-[#8E8E93] transition-colors hover:border-white/10 hover:bg-white/[0.04] hover:text-[#F5F5F7]"
              >
                {sec.icon}
                <span>{sec.label}</span>
              </button>
            ))}
          </nav>
        </SpotlightCard>
      </aside>

      {/* Main Guide Content */}
      <div className="space-y-4">
        {/* A. Pengaturan API */}
        <div id="guide-api" className="scroll-mt-24">
          <SpotlightCard className="overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection("guide-api")}
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
            >
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F5F7]">
                    A. Pengaturan API (Wajib Disiapkan Pertama)
                  </h3>
                  <p className="mt-0.5 text-xs text-[#8E8E93]">
                    Menghubungkan website langsung ke akun Personal atau Group Roblox menggunakan Open Cloud API Key.
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#8E8E93] transition-transform ${
                  openSections["guide-api"] ? "rotate-180" : ""
                }`}
              />
            </button>

            {openSections["guide-api"] && (
              <div className="space-y-3 border-t border-white/8 px-5 py-4 text-xs leading-relaxed text-[#F5F5F7]">
                <ol className="list-decimal space-y-2 pl-5 text-[#D1D1D6]">
                  <li>
                    Buka{" "}
                    <a
                      href="https://create.roblox.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 underline decoration-white/30 underline-offset-2 hover:text-white"
                    >
                      Creator Dashboard Roblox
                      <ExternalLink className="h-3 w-3 stroke-[1.75]" />
                    </a>{" "}
                    → <span className="font-medium text-white">Open Cloud</span> →{" "}
                    <span className="font-medium text-white">API Keys</span> → buat API Key baru.
                  </li>
                  <li>
                    Berikan izin akses{" "}
                    <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">
                      Assets (Read &amp; Write)
                    </code>
                    , lalu salin API Key.
                  </li>
                  <li>
                    Di menu <span className="font-medium text-white">Pengaturan API</span>, tempel API Key tersebut.
                  </li>
                  <li>
                    Pilih target kepemilikan:{" "}
                    <span className="font-medium text-white">Personal Account</span> (isi{" "}
                    <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">
                      User ID
                    </code>
                    ) atau <span className="font-medium text-white">Group</span> (isi{" "}
                    <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">
                      Group ID
                    </code>
                    ).
                  </li>
                  <li>
                    <span className="text-[#8E8E93]">(Opsional)</span> Isi{" "}
                    <span className="font-medium text-white">Nama Target</span> agar log ringkasan di Summary Panel tampil rapi.
                  </li>
                  <li>
                    Klik <span className="font-medium text-white">Test Connection</span> untuk memastikan koneksi berhasil (status berubah menjadi{" "}
                    <code className="rounded bg-emerald-400/15 px-1.5 py-0.5 font-mono text-[11px] text-emerald-300">
                      Connected
                    </code>
                    ).
                  </li>
                </ol>

                <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-black/30 p-3 text-[11px] text-[#8E8E93]">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F5F5F7] stroke-[1.75]" />
                  <span>
                    <strong className="text-[#F5F5F7]">Catatan Keamanan:</strong> API Key hanya disimpan di browser lokal (<code className="font-mono">localStorage</code>), tidak pernah disimpan di database server.
                  </span>
                </div>
              </div>
            )}
          </SpotlightCard>
        </div>

        {/* B. Bulk Processor */}
        <div id="guide-bulk" className="scroll-mt-24">
          <SpotlightCard className="overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection("guide-bulk")}
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
            >
              <div className="flex items-center gap-2.5">
                <AudioLines className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F5F7]">
                    B. Bulk Processor (Upload File Audio Lokal)
                  </h3>
                  <p className="mt-0.5 text-xs text-[#8E8E93]">
                    Konversi massal file audio lokal dengan preset bypass lalu unduh sebagai ZIP atau lanjutkan ke Auto-Upload.
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#8E8E93] transition-transform ${
                  openSections["guide-bulk"] ? "rotate-180" : ""
                }`}
              />
            </button>

            {openSections["guide-bulk"] && (
              <div className="space-y-3 border-t border-white/8 px-5 py-4 text-xs leading-relaxed text-[#D1D1D6]">
                <ol className="list-decimal space-y-2 pl-5">
                  <li>
                    Drag &amp; drop atau pilih banyak file audio (<code className="font-mono">.mp3</code>, <code className="font-mono">.wav</code>, <code className="font-mono">.ogg</code>, <code className="font-mono">.m4a</code>).
                  </li>
                  <li>
                    Cek parameter global: default Speed <code className="tabular-nums font-mono text-white">2.3x</code>, format <code className="font-mono text-white">OGG 256 kbps</code>, dan otomatis terhitung <code className="tabular-nums font-mono text-white">PlaybackSpeed = 0.4347</code>.
                  </li>
                  <li>
                    Ubah nama/judul lagu di tabel antrean jika diperlukan (judul ini akan dipakai sebagai nama aset di Roblox).
                  </li>
                  <li>
                    Klik <span className="font-medium text-white">Proses Semua</span> untuk memulai konversi massal di browser, lalu klik <span className="font-medium text-white">Download Semua (ZIP)</span> atau buka tab <span className="font-medium text-white">Auto-Upload</span> untuk mengunggah ke Roblox.
                  </li>
                </ol>

                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-[#8E8E93]">
                    Metadata Description otomatis yang dikirim ke Roblox:
                  </div>
                  <pre className="tabular-nums overflow-x-auto rounded-xl border border-white/10 bg-[#050507] p-3 font-mono text-[11px] text-[#F5F5F7]">
                    <code>
                      Converted via CVA STUDIO CONVERTER V2 | Speed 2.3x (PlaybackSpeed=0.4347) | OGG 256 kbps
                    </code>
                  </pre>
                </div>
              </div>
            )}
          </SpotlightCard>
        </div>

        {/* C. Multi-Link Auto */}
        <div id="guide-multilink" className="scroll-mt-24">
          <SpotlightCard className="overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection("guide-multilink")}
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
            >
              <div className="flex items-center gap-2.5">
                <Link2 className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F5F7]">
                    C. Multi-Link Auto (Ekstrak Link &amp; Auto-Upload)
                  </h3>
                  <p className="mt-0.5 text-xs text-[#8E8E93]">
                    Tempel banyak link YouTube, Spotify, SoundCloud, Instagram, TikTok untuk ekstraksi judul asli, konversi 2.3x, dan auto-upload.
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#8E8E93] transition-transform ${
                  openSections["guide-multilink"] ? "rotate-180" : ""
                }`}
              />
            </button>

            {openSections["guide-multilink"] && (
              <div className="space-y-3 border-t border-white/8 px-5 py-4 text-xs leading-relaxed text-[#D1D1D6]">
                <ol className="list-decimal space-y-2 pl-5">
                  <li>
                    Buka tab <span className="font-medium text-white">Multi-Link Auto</span>, pastikan status API Key sudah terhubung.
                  </li>
                  <li>
                    Tempelkan satu atau banyak URL di kotak input (<span className="font-medium text-white">1 link per baris</span>).
                  </li>
                  <li>
                    Pastikan opsi <span className="font-medium text-white">Langsung Auto-Upload ke Roblox</span> aktif jika ingin file langsung di-upload begitu selesai konversi.
                  </li>
                  <li>
                    Klik <span className="font-medium text-white">Proses &amp; Auto-Upload</span>.
                  </li>
                  <li>
                    Pantau tabel <span className="font-medium text-white">Hasil Upload (Live Results)</span>: <code className="font-mono text-[11px]">Mengambil Judul... -&gt; Mengunduh... -&gt; Konversi... -&gt; Uploading ke Roblox... -&gt; Selesai</code>.
                  </li>
                  <li>
                    Setelah selesai, gunakan panel <span className="font-medium text-white">Auto-Upload Summary</span> di bagian bawah:
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[#8E8E93]">
                      <li>
                        Klik <code className="font-mono text-[#F5F5F7]">rbxassetid://...</code> untuk menyalin satu ID.
                      </li>
                      <li>
                        Klik <span className="font-medium text-[#F5F5F7]">Store</span> untuk membuka aset langsung di Roblox Creator Store.
                      </li>
                      <li>
                        Klik <span className="font-medium text-[#F5F5F7]">Salin Semua ID</span> pada blok Bulk Copy Raw IDs untuk menyalin seluruh ID sekaligus.
                      </li>
                    </ul>
                  </li>
                </ol>
              </div>
            )}
          </SpotlightCard>
        </div>

        {/* D. Riwayat Upload & Deteksi Moderasi */}
        <div id="guide-history" className="scroll-mt-24">
          <SpotlightCard className="overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection("guide-history")}
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
            >
              <div className="flex items-center gap-2.5">
                <History className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F5F7]">
                    D. Riwayat Upload &amp; Deteksi Moderasi
                  </h3>
                  <p className="mt-0.5 text-xs text-[#8E8E93]">
                    Menyimpan semua lagu yang pernah di-upload secara permanen di browser serta memantau status moderasi Roblox.
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#8E8E93] transition-transform ${
                  openSections["guide-history"] ? "rotate-180" : ""
                }`}
              />
            </button>

            {openSections["guide-history"] && (
              <div className="space-y-3 border-t border-white/8 px-5 py-4 text-xs leading-relaxed text-[#D1D1D6]">
                <ol className="list-decimal space-y-2 pl-5">
                  <li>
                    Buka tab <span className="font-medium text-white">Riwayat Upload</span> untuk melihat seluruh aset tersimpan (tetap aman meskipun halaman di-refresh).
                  </li>
                  <li>
                    Gunakan kolom pencarian atau filter berdasarkan status (<code className="font-mono">Semua</code>, <code className="font-mono">Aktif</code>, <code className="font-mono">Moderasi</code>) dan platform (<code className="font-mono">YT</code>, <code className="font-mono">SP</code>, <code className="font-mono">SC</code>, <code className="font-mono">IG</code>, <code className="font-mono">LOCAL</code>).
                  </li>
                  <li>
                    Klik <span className="font-medium text-white">Bulk Cek Moderasi</span> (atau tombol cek ulang per baris) untuk memindai status aset terbaru dari Roblox.
                  </li>
                </ol>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3">
                    <div className="flex items-center gap-1.5 font-medium text-emerald-300">
                      <ShieldCheck className="h-3.5 w-3.5 stroke-[1.75]" />
                      <span>Aktif</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#8E8E93]">
                      Audio aman dan siap dipakai di Roblox.
                    </p>
                  </div>

                  <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3">
                    <div className="flex items-center gap-1.5 font-medium text-amber-200">
                      <Clock className="h-3.5 w-3.5 stroke-[1.75]" />
                      <span>Menunggu Review</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#8E8E93]">
                      Audio masih dalam peninjauan sistem Roblox.
                    </p>
                  </div>

                  <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-3">
                    <div className="flex items-center gap-1.5 font-medium text-red-300">
                      <ShieldAlert className="h-3.5 w-3.5 stroke-[1.75]" />
                      <span>Moderated</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#8E8E93]">
                      Audio ditolak atau dihapus oleh moderasi Roblox — segera ganti atau re-upload versi baru.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </SpotlightCard>
        </div>

        {/* E. Export Luau */}
        <div id="guide-export" className="scroll-mt-24">
          <SpotlightCard className="overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection("guide-export")}
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
            >
              <div className="flex items-center gap-2.5">
                <Code2 className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F5F7]">
                    E. Export Luau
                  </h3>
                  <p className="mt-0.5 text-xs text-[#8E8E93]">
                    Mengubah hasil upload menjadi kode tabel Luau siap tempel untuk sistem musik Roblox Studio.
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#8E8E93] transition-transform ${
                  openSections["guide-export"] ? "rotate-180" : ""
                }`}
              />
            </button>

            {openSections["guide-export"] && (
              <div className="space-y-3 border-t border-white/8 px-5 py-4 text-xs leading-relaxed text-[#D1D1D6]">
                <ol className="list-decimal space-y-2 pl-5">
                  <li>
                    Buka tab <span className="font-medium text-white">Export Luau</span>.
                  </li>
                  <li>
                    Pilih format keluaran: <code className="font-mono text-white">Luau (--!strict)</code>, <code className="font-mono text-white">JSON</code>, atau <code className="font-mono text-white">CSV</code>.
                  </li>
                  <li>
                    Klik <span className="font-medium text-white">Salin Kode</span> lalu tempel langsung ke dalam ModuleScript daftar lagu di Roblox Studio.
                  </li>
                  <li>
                    Pastikan properti <code className="font-mono text-white">PlaybackSpeed</code> di script musik game mengikuti nilai <code className="tabular-nums font-mono text-white">0.4347</code> agar tempo dan pitch kembali normal saat diputar.
                  </li>
                </ol>

                <pre className="tabular-nums overflow-x-auto rounded-xl border border-white/10 bg-[#050507] p-3 font-mono text-[11px] text-[#F5F5F7]">
                  <code>{`{ Id = "rbxassetid://77271524552129", Title = "Track Title", PlaybackSpeed = 0.4347 }`}</code>
                </pre>
              </div>
            )}
          </SpotlightCard>
        </div>

        {/* F. FAQ & Troubleshooting + Komunitas */}
        <div id="guide-faq" className="scroll-mt-24">
          <SpotlightCard className="overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection("guide-faq")}
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
            >
              <div className="flex items-center gap-2.5">
                <HelpCircle className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F5F7]">
                    F. FAQ &amp; Troubleshooting Singkat
                  </h3>
                  <p className="mt-0.5 text-xs text-[#8E8E93]">
                    Jawaban cepat untuk error API dan pengaturan PlaybackSpeed di Roblox Studio.
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#8E8E93] transition-transform ${
                  openSections["guide-faq"] ? "rotate-180" : ""
                }`}
              />
            </button>

            {openSections["guide-faq"] && (
              <div className="space-y-3 border-t border-white/8 px-5 py-4 text-xs leading-relaxed text-[#D1D1D6]">
                <div className="rounded-xl border border-white/8 bg-black/25 p-3.5">
                  <div className="font-semibold text-[#F5F5F7]">
                    Kenapa muncul <code className="font-mono">401 Unauthorized</code>?
                  </div>
                  <p className="mt-1 text-[#8E8E93]">
                    Pastikan API Key masih aktif, memiliki izin <code className="font-mono">Assets Read &amp; Write</code>, dan <code className="font-mono">User ID</code> / <code className="font-mono">Group ID</code> sesuai.
                  </p>
                </div>

                <div className="rounded-xl border border-white/8 bg-black/25 p-3.5">
                  <div className="font-semibold text-[#F5F5F7]">
                    Kenapa muncul <code className="font-mono">429 Too Many Requests</code>?
                  </div>
                  <p className="mt-1 text-[#8E8E93]">
                    Terlalu banyak request dalam waktu singkat; sistem otomatis memberi jeda — tunggu beberapa detik lalu klik <code className="font-mono">Retry</code>.
                  </p>
                </div>

                <div className="rounded-xl border border-white/8 bg-black/25 p-3.5">
                  <div className="font-semibold text-[#F5F5F7]">
                    Kenapa lagu jadi cepat saat diputar di Roblox Studio?
                  </div>
                  <p className="mt-1 text-[#8E8E93]">
                    Atur <code className="font-mono">Sound.PlaybackSpeed</code> ke{" "}
                    <code className="tabular-nums font-mono text-[#F5F5F7]">0.4347</code> (untuk hasil konversi <code className="font-mono">2.3x</code>).
                  </p>
                </div>
              </div>
            )}
          </SpotlightCard>
        </div>

        {/* Community Access Card */}
        <SpotlightCard className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-semibold text-[#F5F5F7]">
                Akses Komunitas CVA STUDIO
              </h4>
              <p className="mt-0.5 text-xs text-[#8E8E93]">
                Butuh bantuan lebih lanjut atau pembaruan preset? Bergabung ke server Discord resmi CVA STUDIO.
              </p>
            </div>
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#070709] transition-opacity hover:opacity-90"
            >
              <ExternalLink className="h-3.5 w-3.5 stroke-[1.75]" />
              <span>Join Discord CVA STUDIO</span>
            </a>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
}
