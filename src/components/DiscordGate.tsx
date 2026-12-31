"use client";

import React, { useState } from "react";
import {
  ExternalLink,
  CheckCircle2,
  ArrowRight,
  LogIn,
  X,
} from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import type { CvaDiscordProfile, Locale } from "@/types/audio";
import type { Dictionary } from "@/lib/i18n";

interface DiscordGateProps {
  locale: Locale;
  dict: Dictionary;
  oauthConfigured: boolean;
  initialProfile?: CvaDiscordProfile | null;
  isEditing?: boolean;
  onCancelEdit?: () => void;
  onEnter: (profile: CvaDiscordProfile) => void;
}

export const DISCORD_INVITE_URL = "https://discord.gg/WNEZFXasn";

export function DiscordGate({
  locale,
  dict,
  oauthConfigured,
  initialProfile,
  isEditing = false,
  onCancelEdit,
  onEnter,
}: DiscordGateProps) {
  const [hasClickedJoin, setHasClickedJoin] = useState(isEditing);
  const [displayName, setDisplayName] = useState(
    initialProfile?.displayName ?? ""
  );
  const [username, setUsername] = useState(initialProfile?.username ?? "");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDisplay = displayName.trim();
    const rawUser = username.trim().replace(/^@+/, "");

    if (!cleanDisplay || !rawUser) {
      setError(dict.discord.validationError);
      return;
    }

    onEnter({
      displayName: cleanDisplay,
      username: `@${rawUser}`,
      avatarUrl: initialProfile?.mode === "oauth" ? initialProfile.avatarUrl : null,
      joinedAt: initialProfile?.joinedAt ?? new Date().toISOString(),
      mode: "manual",
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <SpotlightCard className="w-full max-w-lg p-7 sm:p-8">
        {isEditing && onCancelEdit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="absolute right-4 top-4 rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-[#8E8E93] hover:border-white/25 hover:text-[#F5F5F7]"
          >
            <X className="h-4 w-4 stroke-[1.75]" />
          </button>
        )}

        <div className="flex flex-col items-center text-center">
          <div className="mb-4 h-14 w-14 overflow-hidden rounded-2xl border border-white/15 bg-black">
            <img
              src="/cva-logo.jpg"
              alt="CVA STUDIO"
              className="h-full w-full object-cover"
            />
          </div>

          <h2 className="text-base font-semibold tracking-wide text-[#F5F5F7]">
            {dict.brand}
          </h2>

          <p className="mt-2 max-w-md text-xs leading-relaxed text-[#8E8E93]">
            {dict.discord.gateSubtitle}
          </p>

          <div className="mt-5 w-full">
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setHasClickedJoin(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#070709] transition-opacity hover:opacity-90"
            >
              <ExternalLink className="h-4 w-4 stroke-[1.75]" />
              <span>{dict.discord.joinCommunity}</span>
            </a>
          </div>

          {hasClickedJoin ? (
            <form onSubmit={handleSubmit} className="mt-5 w-full space-y-3 text-left">
              <div>
                <label className="block text-[11px] font-medium text-[#8E8E93]">
                  {dict.discord.displayNameLabel}
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    setError(null);
                  }}
                  placeholder={dict.discord.displayNamePlaceholder}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs text-[#F5F5F7] placeholder-[#8E8E93]/50 outline-none focus:border-white/35"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#8E8E93]">
                  {dict.discord.usernameLabel}
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError(null);
                  }}
                  placeholder={dict.discord.usernamePlaceholder}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 font-mono text-xs text-[#F5F5F7] placeholder-[#8E8E93]/50 outline-none focus:border-white/35"
                />
              </div>

              {error && (
                <p className="text-[11px] text-red-300/90">{error}</p>
              )}

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-[#F5F5F7] transition-colors hover:border-white/35 hover:bg-white/15"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-300 stroke-[1.75]" />
                <span>
                  {isEditing
                    ? dict.discord.saveProfile
                    : dict.discord.confirmJoined}
                </span>
              </button>
            </form>
          ) : (
            <div className="mt-4 w-full space-y-3">
              <button
                type="button"
                disabled
                className="inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-[#8E8E93] opacity-50"
              >
                <ArrowRight className="h-4 w-4 stroke-[1.75]" />
                <span>{dict.discord.confirmJoined}</span>
              </button>
              <p className="text-[11px] text-[#8E8E93]">
                {dict.discord.waitingHint}
              </p>
            </div>
          )}

          {oauthConfigured && (
            <div className="mt-4 w-full border-t border-white/10 pt-4">
              <a
                href={`/api/auth/discord?locale=${locale}`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-[11px] font-medium text-[#8E8E93] transition-colors hover:border-white/25 hover:text-[#F5F5F7]"
              >
                <LogIn className="h-3.5 w-3.5 stroke-[1.75]" />
                <span>{dict.discord.oauthOptional}</span>
              </a>
            </div>
          )}
        </div>
      </SpotlightCard>
    </div>
  );
}
