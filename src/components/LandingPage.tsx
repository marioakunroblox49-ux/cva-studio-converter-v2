"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  AudioLines,
  ChevronDown,
  CloudUpload,
  Code2,
  ExternalLink,
  KeyRound,
  Link2,
  Music2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import type { Locale } from "@/types/audio";

interface LandingPageProps {
  locale: Locale;
  onOpenAuth: () => void;
}

interface RealtimeStats {
  totalUsers: number;
  totalAudios: number;
  totalVisits: number;
}

const DISCORD_URL = "https://discord.gg/Pgg4h5NsN";
const TIKTOK_URL = "https://www.tiktok.com/@cvastudio21?_r=1&_t=ZS-9Cjc4RcSGi0";

export function LandingPage({ locale, onOpenAuth }: LandingPageProps) {
  const isId = locale === "id";
  const [stats, setStats] = useState<RealtimeStats>({
    totalUsers: 0,
    totalAudios: 0,
    totalVisits: 0,
  });
  const [displayStats, setDisplayStats] = useState<RealtimeStats>({
    totalUsers: 0,
    totalAudios: 0,
    totalVisits: 0,
  });
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const navInnerRef = useRef<HTMLDivElement>(null);
  const animatedValsRef = useRef<RealtimeStats>({
    totalUsers: 0,
    totalAudios: 0,
    totalVisits: 0,
  });

  // Track 1 visit per tab session + poll /api/stats every 10s
  useEffect(() => {
    let isMounted = true;

    const fetchLatestStats = async () => {
      try {
        const res = await fetch("/api/stats", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as Partial<RealtimeStats>;
        if (!isMounted) return;
        setStats({
          totalUsers: Number(data.totalUsers) || 0,
          totalAudios: Number(data.totalAudios) || 0,
          totalVisits: Number(data.totalVisits) || 0,
        });
      } catch {
        // ignore transient network errors
      }
    };

    const trackVisitAndLoad = async () => {
      try {
        const trackedKey = "cva_lp_visit_tracked";
        const alreadyTracked = sessionStorage.getItem(trackedKey) === "1";
        if (!alreadyTracked) {
          let sid = sessionStorage.getItem("cva_visit_sid");
          if (!sid) {
            sid = `sid_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            sessionStorage.setItem("cva_visit_sid", sid);
          }
          sessionStorage.setItem(trackedKey, "1");
          const res = await fetch("/api/stats/visit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId: sid }),
            cache: "no-store",
          });
          if (res.ok && isMounted) {
            const data = (await res.json()) as Partial<RealtimeStats>;
            setStats({
              totalUsers: Number(data.totalUsers) || 0,
              totalAudios: Number(data.totalAudios) || 0,
              totalVisits: Number(data.totalVisits) || 0,
            });
            return;
          }
        }
      } catch {
        // ignore
      }
      await fetchLatestStats();
    };

    void trackVisitAndLoad();
    const timer = setInterval(fetchLatestStats, 10000);
    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, []);

  // GSAP count-up whenever stats update
  useEffect(() => {
    const proxy = { ...animatedValsRef.current };
    const tween = gsap.to(proxy, {
      totalUsers: stats.totalUsers,
      totalAudios: stats.totalAudios,
      totalVisits: stats.totalVisits,
      duration: 0.75,
      ease: "power2.out",
      onUpdate: () => {
        const next = {
          totalUsers: Math.round(proxy.totalUsers),
          totalAudios: Math.round(proxy.totalAudios),
          totalVisits: Math.round(proxy.totalVisits),
        };
        animatedValsRef.current = next;
        setDisplayStats(next);
      },
    });
    return () => {
      tween.kill();
    };
  }, [stats]);

  // GSAP sticky navbar scroll & entrance animations
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.from(".lp-hero-stagger", {
        y: 18,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform",
      });

      ScrollTrigger.create({
        start: 10,
        end: 999999,
        onEnter: () => {
          if (navInnerRef.current) {
            gsap.to(navInnerRef.current, {
              paddingTop: 10,
              paddingBottom: 10,
              duration: 0.35,
              ease: "power2.out",
            });
          }
          if (navRef.current) {
            gsap.to(navRef.current, {
              backgroundColor: "rgba(9, 9, 11, 0.96)",
              boxShadow: "0 12px 40px rgba(0, 0, 0, 0.78)",
              borderBottomColor: "rgba(255, 255, 255, 0.14)",
              duration: 0.35,
              ease: "power2.out",
            });
          }
        },
        onLeaveBack: () => {
          if (navInnerRef.current) {
            gsap.to(navInnerRef.current, {
              paddingTop: 14,
              paddingBottom: 14,
              duration: 0.35,
              ease: "power2.out",
            });
          }
          if (navRef.current) {
            gsap.to(navRef.current, {
              backgroundColor: "rgba(9, 9, 11, 0.85)",
              boxShadow: "0 0 0 rgba(0, 0, 0, 0)",
              borderBottomColor: "rgba(255, 255, 255, 0.10)",
              duration: 0.35,
              ease: "power2.out",
            });
          }
        },
      });

      gsap.utils.toArray<HTMLElement>(".lp-scroll-section").forEach((sec) => {
        const cards = sec.querySelectorAll(".lp-scroll-card");
        if (cards.length === 0) return;
        gsap.from(cards, {
          y: 18,
          opacity: 0,
          duration: 0.55,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: sec,
            start: "top 85%",
            once: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  const formatNum = (n: number) =>
    n.toLocaleString(isId ? "id-ID" : "en-US");

  const features = isId
    ? [
        {
          icon: <Link2 className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />,
          title: "Multi-Link Auto Extractor",
          desc: "Tempel puluhan link YouTube, Spotify, SoundCloud, TikTok, atau Instagram sekaligus dan proses secara paralel.",
        },
        {
          icon: <AudioLines className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />,
          title: "Preset 2.3x / OGG 256 kbps",
          desc: "Konversi cepat berbasis FFmpeg native dengan auto-hitung PlaybackSpeed 0.4347 dan opsi Classic / Preserve Pitch.",
        },
        {
          icon: <CloudUpload className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />,
          title: "Auto-Upload Open Cloud",
          desc: "Unggah langsung ke akun Personal atau Group Roblox secara paralel dengan proteksi rate-limit adaptif.",
        },
        {
          icon: <Music2 className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />,
          title: "Real-Time Title Resolver",
          desc: "Menarik judul asli lagu secara instan dari sumber resmi tanpa memotong tag (Lirik) atau Terjemahan.",
        },
        {
          icon: <KeyRound className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />,
          title: "API Key Terenkripsi Lintas Perangkat",
          desc: "API Key Roblox disimpan terenkripsi AES-256-GCM di server dan sinkron otomatis saat login dari perangkat mana pun.",
        },
        {
          icon: <Code2 className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />,
          title: "Export Luau & Bulk Copy",
          desc: "Hasilkan modul tabel --!strict Luau siap tempel atau salin daftar Judul | rbxassetid:// sekaligus.",
        },
      ]
    : [
        {
          icon: <Link2 className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />,
          title: "Multi-Link Auto Extractor",
          desc: "Paste dozens of YouTube, Spotify, SoundCloud, TikTok, or Instagram links and process them in parallel.",
        },
        {
          icon: <AudioLines className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />,
          title: "2.3x / OGG 256 kbps Engine",
          desc: "Fast native FFmpeg conversion with automatic 0.4347 PlaybackSpeed calculation and Classic / Preserve Pitch modes.",
        },
        {
          icon: <CloudUpload className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />,
          title: "Roblox Open Cloud Auto-Upload",
          desc: "Upload directly to Personal or Group accounts in parallel with adaptive rate-limit protection.",
        },
        {
          icon: <Music2 className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />,
          title: "Real-Time Title Resolver",
          desc: "Instantly fetches original track titles across supported platforms without stripping original tags.",
        },
        {
          icon: <KeyRound className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />,
          title: "AES-256 Encrypted Cross-Device Sync",
          desc: "Roblox API Keys are encrypted with AES-256-GCM on the server and synced seamlessly across devices.",
        },
        {
          icon: <Code2 className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />,
          title: "Luau Export & Bulk Copy",
          desc: "Generate strict --!strict Luau ModuleScripts or copy Title | rbxassetid:// lists in one click.",
        },
      ];

  const steps = isId
    ? [
        {
          num: "01",
          title: "Daftar Akun & Simpan API Key",
          desc: "Buat akun CVA STUDIO gratis, lalu simpan Roblox Open Cloud API Key Anda secara terenkripsi di Pengaturan API.",
        },
        {
          num: "02",
          title: "Tempel Link atau Upload File Audio",
          desc: "Masukkan puluhan link YouTube/Spotify/SoundCloud/TikTok atau seret file MP3/WAV/OGG ke Bulk Processor.",
        },
        {
          num: "03",
          title: "Konversi & Auto-Upload ke Roblox",
          desc: "Sistem mengonversi ke 2.3x OGG 256 kbps, mengunggah ke Roblox, dan langsung memberi rbxassetid:// siap pakai.",
        },
      ]
    : [
        {
          num: "01",
          title: "Create Account & Save API Key",
          desc: "Sign up for a free CVA STUDIO account and store your Roblox Open Cloud API Key securely with AES-256 encryption.",
        },
        {
          num: "02",
          title: "Paste Links or Drop Audio Files",
          desc: "Paste dozens of YouTube, Spotify, SoundCloud, or TikTok links, or drop local MP3/WAV/OGG files.",
        },
        {
          num: "03",
          title: "Convert & Auto-Upload to Roblox",
          desc: "Audio is converted to 2.3x OGG 256 kbps, uploaded to Roblox, and returned as ready-to-use rbxassetid:// links.",
        },
      ];

  const faqs = isId
    ? [
        {
          q: "Apakah API Key Roblox saya aman disimpan di CVA STUDIO?",
          a: "Ya. API Key Anda dienkripsi menggunakan AES-256-GCM di server dan tidak pernah dikirim kembali dalam bentuk plaintext ke browser.",
        },
        {
          q: "Kenapa kecepatan default memakai 2.3x dengan PlaybackSpeed 0.4347?",
          a: "Preset 2.3x mengoptimalkan durasi dan ukuran audio saat di-upload ke Roblox, lalu PlaybackSpeed = 0.4347 mengembalikan tempo & nada asli lagu di dalam game.",
        },
        {
          q: "Platform apa saja yang didukung di Multi-Link Auto?",
          a: "Mendukung YouTube, Spotify, SoundCloud, TikTok, dan Instagram dengan resolusi judul asli secara real-time.",
        },
        {
          q: "Apakah riwayat upload & API Key hilang saat saya logout?",
          a: "Tidak. Logout hanya mengakhiri sesi cookie di browser. Saat login ulang dari HP atau PC lain, API Key dan semua riwayat upload Anda otomatis kembali.",
        },
      ]
    : [
        {
          q: "Is my Roblox Open Cloud API Key safe?",
          a: "Yes. Your API Key is encrypted with AES-256-GCM on the server and never exposed in plaintext in any API response.",
        },
        {
          q: "Why does the default preset use 2.3x speed with 0.4347 PlaybackSpeed?",
          a: "2.3x speed optimizes audio length for upload, and setting Sound.PlaybackSpeed = 0.4347 restores the original tempo and pitch inside Roblox.",
        },
        {
          q: "Which platforms are supported by Multi-Link Auto?",
          a: "YouTube, Spotify, SoundCloud, TikTok, and Instagram are supported with real-time original title resolution.",
        },
        {
          q: "Do I lose my API Key or upload history when I log out?",
          a: "No. Logging out only clears your browser session cookie. Signing back in on any device restores your encrypted API Key and full upload history.",
        },
      ];

  return (
    <div ref={rootRef} className="min-h-screen bg-[#070709] text-[#F5F5F7]">
      {/* Sticky Glassy Black Navbar */}
      <header
        ref={navRef}
        className="sticky top-0 z-50 border-b border-white/10 bg-zinc-950/85 backdrop-blur-xl"
      >
        <div
          ref={navInnerRef}
          className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6"
        >
          <a href="#" className="flex items-center gap-2.5">
            <div className="h-8 w-8 overflow-hidden rounded-xl border border-white/15 bg-black">
              <img
                src="/cva-logo.jpg"
                alt="CVA STUDIO"
                className="h-full w-full object-cover"
              />
            </div>
            <span className="text-sm font-semibold tracking-wider text-[#F5F5F7]">
              CVA STUDIO
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-xs font-medium text-[#8E8E93] md:flex">
            <a
              href="#features"
              className="transition-colors hover:text-[#F5F5F7]"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="transition-colors hover:text-[#F5F5F7]"
            >
              How It Works
            </a>
            <a href="#faq" className="transition-colors hover:text-[#F5F5F7]">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center rounded-lg border border-white/10 bg-white/[0.03] p-0.5 text-[11px] font-medium">
              <Link
                href="/en"
                className={`rounded-md px-2 py-1 transition-colors ${
                  locale === "en"
                    ? "bg-white text-[#070709]"
                    : "text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                EN
              </Link>
              <Link
                href="/id"
                className={`rounded-md px-2 py-1 transition-colors ${
                  locale === "id"
                    ? "bg-white text-[#070709]"
                    : "text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                ID
              </Link>
            </div>

            <a
              href={DISCORD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-white/25 sm:inline-flex"
            >
              <span>Discord</span>
              <ExternalLink className="h-3 w-3 text-[#8E8E93] stroke-[1.75]" />
            </a>

            <button
              type="button"
              onClick={onOpenAuth}
              className="hidden rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-white/25 sm:inline-flex"
            >
              {isId ? "Masuk" : "Login"}
            </button>

            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#070709] shadow-sm transition-all hover:opacity-90 active:scale-[0.98]"
            >
              <ArrowRight className="h-3.5 w-3.5 stroke-[2]" />
              <span>Get Started Free</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section with CVA STUDIO Watermark */}
      <section className="relative z-0 overflow-hidden border-b border-white/[0.07] py-20 sm:py-28">
        {/* Watermark Background Image */}
        <div className="pointer-events-none absolute inset-0 z-0">
          <img
            src="/images/cva-hero-bg.jpg"
            alt=""
            className="h-full w-full object-cover object-center opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-zinc-950/80 via-zinc-950/60 to-zinc-950" />
          <div
            className="absolute inset-0 opacity-30"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />
        </div>

        <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6">
          <div className="lp-hero-stagger inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3.5 py-1 text-[11px] font-semibold tracking-wider text-[#F5F5F7] backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            <span>#1 ROBLOX AUDIO TOOL</span>
          </div>

          <h1 className="lp-hero-stagger mt-6 text-4xl font-bold tracking-tight text-[#F5F5F7] sm:text-6xl">
            {isId
              ? "Konversi Audio ke Roblox Secara Instan"
              : "Convert Audio to Roblox Instantly"}
          </h1>

          <p className="lp-hero-stagger mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
            {isId
              ? "Upload file MP3/WAV/OGG atau tempel link YouTube, Spotify, SoundCloud, TikTok & Instagram. Konversi otomatis ke Speed 2.3x OGG 256 kbps dan upload langsung ke akun Roblox Anda dalam hitungan detik."
              : "Upload MP3 files or paste YouTube, SoundCloud & TikTok URLs. Convert, remix with the Pro Audio Studio - EQ, pitch, speed - and upload directly to your Roblox account in seconds."}
          </p>

          <div className="lp-hero-stagger mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FFFFFF] px-6 py-3 text-xs font-semibold text-[#070709] shadow-lg transition-all hover:opacity-90 active:scale-[0.98] sm:text-sm"
            >
              <span>Get Started Free</span>
              <ArrowRight className="h-4 w-4 stroke-[2]" />
            </button>

            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-6 py-3 text-xs font-medium text-[#F5F5F7] backdrop-blur-md transition-colors hover:border-white/30 hover:bg-white/[0.08] sm:text-sm"
            >
              <span>See How It Works</span>
            </a>
          </div>

          {/* 3 Real-Time Stats from /api/stats */}
          <div className="lp-hero-stagger mx-auto mt-14 grid max-w-2xl grid-cols-3 divide-x divide-white/15 rounded-2xl border border-white/10 bg-zinc-950/70 px-4 py-5 backdrop-blur-xl">
            <div className="px-3">
              <div className="tabular-nums text-2xl font-bold tracking-tight text-[#F5F5F7] sm:text-3xl">
                {formatNum(displayStats.totalUsers)}
              </div>
              <div className="mt-1 text-[11px] font-medium text-[#8E8E93] sm:text-xs">
                {isId ? "Total User" : "Creators"}
              </div>
            </div>

            <div className="px-3">
              <div className="tabular-nums text-2xl font-bold tracking-tight text-[#F5F5F7] sm:text-3xl">
                {formatNum(displayStats.totalAudios)}
              </div>
              <div className="mt-1 text-[11px] font-medium text-[#8E8E93] sm:text-xs">
                {isId ? "Audio Diupload" : "Audios Uploaded"}
              </div>
            </div>

            <div className="px-3">
              <div className="tabular-nums text-2xl font-bold tracking-tight text-[#F5F5F7] sm:text-3xl">
                {formatNum(displayStats.totalVisits)}
              </div>
              <div className="mt-1 text-[11px] font-medium text-[#8E8E93] sm:text-xs">
                {isId ? "Total Kunjungan" : "Total Visits"}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section
        id="features"
        className="lp-scroll-section mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20"
      >
        <div className="mb-10 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-[#8E8E93]">
            <Sparkles className="h-3 w-3 stroke-[1.75]" />
            FEATURES
          </span>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#F5F5F7] sm:text-3xl">
            Everything You Need
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feat) => (
            <SpotlightCard
              key={feat.title}
              className="lp-scroll-card border border-white/10 p-5"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.05]">
                {feat.icon}
              </div>
              <h3 className="mt-4 text-sm font-semibold text-[#F5F5F7]">
                {feat.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#8E8E93]">
                {feat.desc}
              </p>
            </SpotlightCard>
          ))}
        </div>
      </section>

      {/* How It Works Section */}
      <section
        id="how-it-works"
        className="lp-scroll-section border-t border-white/[0.06] bg-white/[0.01] py-16 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-10 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-[#8E8E93]">
              <ShieldCheck className="h-3 w-3 stroke-[1.75]" />
              HOW IT WORKS
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#F5F5F7] sm:text-3xl">
              {isId
                ? "3 Langkah Siap Pakai di Roblox"
                : "3 Steps to Roblox Audio"}
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {steps.map((st) => (
              <SpotlightCard
                key={st.num}
                className="lp-scroll-card border border-white/10 p-6"
              >
                <span className="tabular-nums font-mono text-xs font-semibold text-[#8E8E93]">
                  STEP {st.num}
                </span>
                <h3 className="mt-2 text-base font-semibold text-[#F5F5F7]">
                  {st.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#8E8E93]">
                  {st.desc}
                </p>
              </SpotlightCard>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section
        id="faq"
        className="lp-scroll-section mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-20"
      >
        <div className="mb-8 text-center">
          <span className="inline-flex rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-[#8E8E93]">
            FAQ
          </span>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#F5F5F7] sm:text-3xl">
            {isId ? "Pertanyaan Umum" : "Frequently Asked Questions"}
          </h2>
        </div>

        <div className="space-y-3">
          {faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <SpotlightCard
                key={item.q}
                className="lp-scroll-card border border-white/10"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-xs font-semibold text-[#F5F5F7] sm:text-sm"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#8E8E93] transition-transform duration-200 stroke-[1.75] ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-white/[0.06] px-5 py-3.5 text-xs leading-relaxed text-[#8E8E93]">
                    {item.a}
                  </div>
                )}
              </SpotlightCard>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] bg-zinc-950/80 py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#8E8E93] sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/cva-logo.jpg"
              alt="CVA STUDIO"
              className="h-6 w-6 rounded-lg border border-white/15 object-cover"
            />
            <span className="font-medium text-[#F5F5F7]">CVA STUDIO</span>
            <span>• Roblox Audio Processor &amp; Open Cloud Uploader</span>
          </div>

          <div className="flex items-center gap-4">
            <a
              href={DISCORD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-[#F5F5F7]"
            >
              <span>Discord</span>
              <ExternalLink className="h-3 w-3 stroke-[1.75]" />
            </a>
            <a
              href={TIKTOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-[#F5F5F7]"
            >
              <span>TikTok</span>
              <ExternalLink className="h-3 w-3 stroke-[1.75]" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
