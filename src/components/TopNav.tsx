"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  AudioLines,
  Link2,
  CloudUpload,
  History,
  Code2,
  SlidersHorizontal,
  BookOpen,
  User,
  ChevronDown,
  Pencil,
  LogOut,
  Check,
  KeyRound,
} from "lucide-react";
import type {
  ActiveTab,
  CvaDiscordProfile,
  Locale,
  RobloxApiProfile,
} from "@/types/audio";
import type { Dictionary } from "@/lib/i18n";

interface TopNavProps {
  locale: Locale;
  dict: Dictionary;
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  apiStatus: "connected" | "unconfigured" | "error";
  queueCount: number;
  multiLinkCount: number;
  uploadedCount: number;
  historyCount: number;
  discordUser: CvaDiscordProfile | null;
  onEditProfile: () => void;
  onLogoutProfile: () => void;
  apiProfiles: RobloxApiProfile[];
  activeApiProfileId: string | null;
  onSwitchApiProfile: (id: string) => void;
}

export function TopNav({
  locale,
  dict,
  activeTab,
  onTabChange,
  apiStatus,
  queueCount,
  multiLinkCount,
  uploadedCount,
  historyCount,
  discordUser,
  onEditProfile,
  onLogoutProfile,
  apiProfiles,
  activeApiProfileId,
  onSwitchApiProfile,
}: TopNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [apiMenuOpen, setApiMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hasInitializedPillRef = useRef(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const apiMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      if (headerRef.current) {
        gsap.from(headerRef.current, {
          y: 16,
          opacity: 0,
          duration: 0.55,
          ease: "power3.out",
          clearProps: "transform",
        });
      }

      ScrollTrigger.create({
        start: 10,
        end: 999999,
        onEnter: () => {
          if (innerRef.current) {
            gsap.to(innerRef.current, {
              paddingTop: 8,
              paddingBottom: 8,
              duration: 0.35,
              ease: "power2.out",
            });
          }
          if (headerRef.current) {
            gsap.to(headerRef.current, {
              backgroundColor: "rgba(9, 9, 11, 0.96)",
              backdropFilter: "blur(24px)",
              boxShadow: "0 12px 40px rgba(0, 0, 0, 0.78)",
              borderBottomColor: "rgba(255, 255, 255, 0.14)",
              duration: 0.35,
              ease: "power2.out",
            });
          }
        },
        onLeaveBack: () => {
          if (innerRef.current) {
            gsap.to(innerRef.current, {
              paddingTop: 12,
              paddingBottom: 12,
              duration: 0.35,
              ease: "power2.out",
            });
          }
          if (headerRef.current) {
            gsap.to(headerRef.current, {
              backgroundColor: "rgba(9, 9, 11, 0.85)",
              backdropFilter: "blur(24px)",
              boxShadow: "0 0 0 rgba(0, 0, 0, 0)",
              borderBottomColor: "rgba(255, 255, 255, 0.10)",
              duration: 0.35,
              ease: "power2.out",
            });
          }
        },
      });
    }, headerRef);

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    const updatePill = (animate: boolean) => {
      const activeEl = tabRefs.current[activeTab];
      const pillEl = pillRef.current;
      if (!activeEl || !pillEl) return;

      const target = {
        x: activeEl.offsetLeft,
        y: activeEl.offsetTop,
        width: activeEl.offsetWidth,
        height: activeEl.offsetHeight,
        opacity: 1,
      };

      if (animate && hasInitializedPillRef.current) {
        gsap.to(pillEl, {
          ...target,
          duration: 0.35,
          ease: "power3.out",
          overwrite: "auto",
        });
      } else {
        gsap.set(pillEl, target);
        hasInitializedPillRef.current = true;
      }
    };

    updatePill(true);
    const handleResize = () => updatePill(false);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [activeTab, locale, queueCount, multiLinkCount, uploadedCount, historyCount]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (
        apiMenuRef.current &&
        !apiMenuRef.current.contains(e.target as Node)
      ) {
        setApiMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const activeApiProfile =
    apiProfiles.find((p) => p.id === activeApiProfileId) ?? null;
  const tabs: {
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: "processor",
      label: dict.nav.processor,
      icon: <AudioLines className="h-4 w-4 stroke-[1.75]" />,
      badge: queueCount > 0 ? queueCount : undefined,
    },
    {
      id: "multilink",
      label: dict.nav.multilink,
      icon: <Link2 className="h-4 w-4 stroke-[1.75]" />,
      badge: multiLinkCount > 0 ? multiLinkCount : undefined,
    },
    {
      id: "upload",
      label: dict.nav.upload,
      icon: <CloudUpload className="h-4 w-4 stroke-[1.75]" />,
      badge: uploadedCount > 0 ? uploadedCount : undefined,
    },
    {
      id: "history",
      label: dict.nav.history,
      icon: <History className="h-4 w-4 stroke-[1.75]" />,
      badge: historyCount > 0 ? historyCount : undefined,
    },
    {
      id: "export",
      label: dict.nav.export,
      icon: <Code2 className="h-4 w-4 stroke-[1.75]" />,
    },
    {
      id: "settings",
      label: dict.nav.settings,
      icon: <SlidersHorizontal className="h-4 w-4 stroke-[1.75]" />,
    },
    {
      id: "guide",
      label: dict.nav.guide,
      icon: <BookOpen className="h-4 w-4 stroke-[1.75]" />,
    },
  ];

  const badgeStyle =
    apiStatus === "connected"
      ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300/90"
      : apiStatus === "error"
        ? "border-red-400/20 bg-red-400/10 text-red-300/90"
        : "border-white/10 bg-white/5 text-[#8E8E93]";

  const dotStyle =
    apiStatus === "connected"
      ? "bg-emerald-400/90"
      : apiStatus === "error"
        ? "bg-red-400/90"
        : "bg-zinc-500";

  const badgeText =
    apiStatus === "connected"
      ? dict.apiBadge.connected
      : apiStatus === "error"
        ? dict.apiBadge.error
        : dict.apiBadge.unconfigured;

  return (
    <header
      ref={headerRef}
      className="liquid-glass-nav sticky top-0 z-50 border-b border-white/10 bg-zinc-950/85 backdrop-blur-xl"
    >
      <div
        ref={innerRef}
        className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6"
      >
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 overflow-hidden rounded-xl border border-white/15 bg-black">
            <img
              src="/cva-logo.jpg"
              alt="CVA STUDIO"
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-wide text-[#F5F5F7]">
              {dict.brand}
            </h1>
            <p className="hidden text-[11px] text-[#8E8E93] sm:block">
              {dict.subtitle}
            </p>
          </div>
        </div>

        <nav
          ref={navRef}
          className="relative order-3 flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-white/[0.03] p-1 lg:order-2 lg:w-auto"
        >
          <div
            ref={pillRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 z-0 rounded-lg bg-[#FFFFFF] opacity-0 shadow-sm"
          />
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`relative z-10 flex shrink-0 items-center gap-2 rounded-lg bg-transparent px-3 py-1.5 text-xs font-medium transition-colors duration-200 ${
                  isActive
                    ? "text-[#070709]"
                    : "text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`tabular-nums rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition-colors duration-200 ${
                      isActive
                        ? "bg-black/10 text-[#070709]"
                        : "bg-white/10 text-[#F5F5F7]"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="order-2 flex items-center gap-2 lg:order-3">
          {discordUser && (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] py-1 pl-1.5 pr-2.5 transition-colors hover:border-white/30"
              >
                <div className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-white/[0.06]">
                  {discordUser.avatarUrl ? (
                    <img
                      src={discordUser.avatarUrl}
                      alt={discordUser.displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-3.5 w-3.5 text-[#F5F5F7] stroke-[1.75]" />
                  )}
                </div>

                <div className="hidden text-left leading-tight sm:block">
                  <div className="flex items-center gap-1.5">
                    <span className="max-w-[90px] truncate text-[11px] font-semibold text-[#F5F5F7]">
                      {discordUser.displayName}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-1.5 py-0.2 text-[9px] font-medium text-emerald-300/90">
                      <span className="h-1 w-1 rounded-full bg-emerald-400" />
                      {dict.auth.memberBadge}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-[#8E8E93]">
                    {discordUser.username}
                  </div>
                </div>

                <ChevronDown className="h-3 w-3 text-[#8E8E93] stroke-[1.75]" />
              </button>

              {menuOpen && (
                <div className="liquid-glass absolute right-0 mt-2 w-52 rounded-xl p-1.5 shadow-xl">
                  <div className="border-b border-white/10 px-3 py-2 sm:hidden">
                    <div className="text-xs font-semibold text-[#F5F5F7]">
                      {discordUser.displayName}
                    </div>
                    <div className="font-mono text-[10px] text-[#8E8E93]">
                      {discordUser.username}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onEditProfile();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[#F5F5F7] transition-colors hover:bg-white/[0.06]"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#8E8E93] stroke-[1.75]" />
                    <span>{dict.auth.editProfile}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogoutProfile();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-red-300/90 transition-colors hover:bg-red-400/10"
                  >
                    <LogOut className="h-3.5 w-3.5 stroke-[1.75]" />
                    <span>{dict.auth.logout}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <div ref={apiMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setApiMenuOpen((prev) => !prev)}
              className={`flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${badgeStyle}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${dotStyle}`} />
              <span className="max-w-[140px] truncate">
                {activeApiProfile
                  ? `${dict.settings.quickActivePrefix}: ${activeApiProfile.label}`
                  : badgeText}
              </span>
              <ChevronDown className="h-3 w-3 opacity-70 stroke-[1.75]" />
            </button>

            {apiMenuOpen && (
              <div className="liquid-glass absolute right-0 mt-2 w-64 rounded-xl p-1.5 shadow-xl">
                <div className="border-b border-white/10 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-[#8E8E93]">
                  {dict.settings.profilesTitle}
                </div>

                {apiProfiles.length === 0 ? (
                  <div className="px-3 py-3 text-[11px] text-[#8E8E93]">
                    {dict.settings.noProfiles}
                  </div>
                ) : (
                  <div className="max-h-60 space-y-0.5 overflow-y-auto py-1">
                    {apiProfiles.map((prof) => {
                      const isActive = prof.id === activeApiProfileId;
                      return (
                        <button
                          key={prof.id}
                          type="button"
                          onClick={() => {
                            onSwitchApiProfile(prof.id);
                            setApiMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                            isActive
                              ? "bg-white/10 text-[#F5F5F7]"
                              : "text-[#8E8E93] hover:bg-white/[0.05] hover:text-[#F5F5F7]"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                  prof.isConnected
                                    ? "bg-emerald-400"
                                    : "bg-zinc-500"
                                }`}
                              />
                              <span className="truncate font-medium text-[#F5F5F7]">
                                {prof.label}
                              </span>
                            </div>
                            <div className="tabular-nums pl-3 font-mono text-[10px] text-[#8E8E93]">
                              {prof.ownerType.toUpperCase()} • {prof.ownerId}
                            </div>
                          </div>
                          {isActive && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#F5F5F7] stroke-[2]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="border-t border-white/10 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setApiMenuOpen(false);
                      onTabChange("settings");
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[11px] font-medium text-[#F5F5F7] transition-colors hover:bg-white/[0.06]"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-[#8E8E93] stroke-[1.75]" />
                    <span>{dict.settings.quickManageLink}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center rounded-lg border border-white/10 bg-white/[0.03] p-0.5 text-[11px] font-medium">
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
          </div>
        </div>
      </div>
    </header>
  );
}
