"use client";

import React, { useState } from "react";
import { ExternalLink, CheckCircle2, Loader2, X } from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import type { CvaDiscordProfile } from "@/types/audio";
import type { Dictionary } from "@/lib/i18n";

interface DiscordGateProps {
  dict: Dictionary;
  initialProfile?: CvaDiscordProfile | null;
  isEditing?: boolean;
  onCancelEdit?: () => void;
  onEnter: (profile: CvaDiscordProfile) => void;
}

export const DISCORD_INVITE_URL = "https://discord.gg/WNEZFXasn";

export function DiscordGate({
  dict,
  initialProfile,
  isEditing = false,
  onCancelEdit,
  onEnter,
}: DiscordGateProps) {
  const [displayName, setDisplayName] = useState(
    initialProfile?.displayName ?? ""
  );
  const [username, setUsername] = useState(initialProfile?.username ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDisplay = displayName.trim();
    const rawUser = username.trim().replace(/^@+/, "");

    if (!cleanDisplay || !rawUser) {
      setError(dict.discord.validationError);
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/users/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId:
            isEditing && initialProfile?.userId
              ? initialProfile.userId
              : undefined,
          displayName: cleanDisplay,
          username: `@${rawUser}`,
          joinedAt: initialProfile?.joinedAt,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        user?: CvaDiscordProfile;
        error?: string;
      };

      const registeredProfile: CvaDiscordProfile =
        res.ok && data.user
          ? data.user
          : {
              userId: `cva_${rawUser.toLowerCase().replace(/[^a-z0-9_.-]/g, "_")}`,
              displayName: cleanDisplay,
              username: `@${rawUser}`,
              avatarUrl: null,
              joinedAt: initialProfile?.joinedAt ?? new Date().toISOString(),
              mode: "manual",
            };

      setIsExiting(true);
      setTimeout(() => {
        onEnter(registeredProfile);
      }, 280);
    } catch {
      // Fallback to local profile if offline
      const fallbackProfile: CvaDiscordProfile = {
        userId: `cva_${rawUser.toLowerCase().replace(/[^a-z0-9_.-]/g, "_")}`,
        displayName: cleanDisplay,
        username: `@${rawUser}`,
        avatarUrl: null,
        joinedAt: initialProfile?.joinedAt ?? new Date().toISOString(),
        mode: "manual",
      };
      setIsExiting(true);
      setTimeout(() => {
        onEnter(fallbackProfile);
      }, 280);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md transition-opacity duration-300 ${
        isExiting ? "opacity-0" : "opacity-100"
      }`}
    >
      <SpotlightCard
        className={`glass-shimmer w-full max-w-lg p-7 sm:p-8 ${
          isExiting ? "runaway-modal-exit" : "runaway-modal-enter"
        }`}
      >
        {isEditing && onCancelEdit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="absolute right-4 top-4 z-20 rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-[#8E8E93] transition-colors hover:border-white/25 hover:text-[#F5F5F7]"
          >
            <X className="h-4 w-4 stroke-[1.75]" />
          </button>
        )}

        <div className="flex flex-col items-center text-center">
          <div className="mb-4 h-14 w-14 overflow-hidden rounded-2xl border border-white/15 bg-black shadow-lg">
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
              className="glass-btn-sweep inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-medium text-[#F5F5F7] transition-all hover:border-white/30 hover:bg-white/[0.1] active:scale-[0.98]"
            >
              <ExternalLink className="h-4 w-4 stroke-[1.75]" />
              <span>{dict.discord.joinCommunity}</span>
            </a>
          </div>

          <form
            onSubmit={handleSubmit}
            className="mt-5 w-full space-y-3 text-left"
          >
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
                className="mt-1 w-full rounded-xl border border-white/12 bg-black/45 px-3.5 py-2.5 text-xs text-[#F5F5F7] placeholder-[#8E8E93]/50 outline-none transition-colors focus:border-white/40"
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
                className="mt-1 w-full rounded-xl border border-white/12 bg-black/45 px-3.5 py-2.5 font-mono text-xs text-[#F5F5F7] placeholder-[#8E8E93]/50 outline-none transition-colors focus:border-white/40"
              />
            </div>

            {error && (
              <p className="text-[11px] text-red-300/90">{error}</p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="glass-btn-sweep inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#070709] transition-all hover:opacity-95 active:scale-[0.98] disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin stroke-[1.75]" />
              ) : (
                <CheckCircle2 className="h-4 w-4 stroke-[1.75]" />
              )}
              <span>
                {isSubmitting
                  ? dict.discord.registering
                  : isEditing
                    ? dict.discord.saveProfile
                    : dict.discord.confirmJoined}
              </span>
            </button>
          </form>

          <p className="mt-3 text-[11px] text-[#8E8E93]">
            {dict.discord.waitingHint}
          </p>
        </div>
      </SpotlightCard>
    </div>
  );
}
