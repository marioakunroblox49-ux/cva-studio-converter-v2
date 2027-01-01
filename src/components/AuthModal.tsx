"use client";

import React, { useState } from "react";
import { CheckCircle2, Eye, EyeOff, Loader2, LogIn, UserPlus, X } from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import type { CvaDiscordProfile } from "@/types/audio";
import type { Dictionary } from "@/lib/i18n";

interface AuthModalProps {
  dict: Dictionary;
  initialProfile?: CvaDiscordProfile | null;
  isEditing?: boolean;
  onCancelEdit?: () => void;
  onEnter: (profile: CvaDiscordProfile) => void;
}

type AuthMode = "login" | "register";

export function AuthModal({
  dict,
  initialProfile,
  isEditing = false,
  onCancelEdit,
  onEnter,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(isEditing ? "register" : "login");
  const [displayName, setDisplayName] = useState(
    initialProfile?.displayName ?? ""
  );
  const [username, setUsername] = useState(
    initialProfile?.username?.replace(/^@+/, "") ?? ""
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const finishWithRunaway = (profile: CvaDiscordProfile) => {
    setIsExiting(true);
    setTimeout(() => {
      onEnter(profile);
    }, 400);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanDisplay = displayName.trim();
    const rawUser = username.trim().replace(/^@+/, "");

    if (isEditing) {
      if (!cleanDisplay || !rawUser) {
        setError(dict.auth.validationError);
        return;
      }
      setIsSubmitting(true);
      try {
        const res = await fetch("/api/users/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: initialProfile?.userId,
            displayName: cleanDisplay,
            username: rawUser,
            isEdit: true,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          user?: CvaDiscordProfile;
          error?: string;
        };
        if (!res.ok || !data.user) {
          setError(data.error || "Gagal memperbarui profil.");
          return;
        }
        finishWithRunaway(data.user);
      } catch {
        setError("Koneksi ke server gagal.");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === "login") {
      if (!rawUser || !password) {
        setError(dict.auth.validationError);
        return;
      }
      setIsSubmitting(true);
      try {
        const res = await fetch("/api/users/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: rawUser, password }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          user?: CvaDiscordProfile;
          error?: string;
        };
        if (!res.ok || !data.user) {
          setError(data.error || "Username atau password salah.");
          return;
        }
        finishWithRunaway(data.user);
      } catch {
        setError("Koneksi ke server gagal.");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Register mode
    if (!cleanDisplay || !rawUser || !password) {
      setError(dict.auth.validationError);
      return;
    }
    if (password.length < 6) {
      setError(dict.auth.passwordLengthError);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/users/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: cleanDisplay,
          username: rawUser,
          password,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        user?: CvaDiscordProfile;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error || "Gagal mendaftarkan akun.");
        return;
      }
      finishWithRunaway(data.user);
    } catch {
      setError("Koneksi ke server gagal.");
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
        className={`glass-shimmer w-full max-w-md p-7 sm:p-8 ${
          isExiting ? "animate-glass-out" : "animate-glass-in"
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
          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#8E8E93]">
            {dict.auth.subtitle}
          </p>

          {!isEditing && (
            <div className="mt-5 grid w-full grid-cols-2 rounded-xl border border-white/10 bg-black/40 p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition-all ${
                  mode === "login"
                    ? "bg-[#FFFFFF] text-[#070709]"
                    : "text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                <LogIn className="h-3.5 w-3.5 stroke-[1.75]" />
                <span>{dict.auth.loginTab}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition-all ${
                  mode === "register"
                    ? "bg-[#FFFFFF] text-[#070709]"
                    : "text-[#8E8E93] hover:text-[#F5F5F7]"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5 stroke-[1.75]" />
                <span>{dict.auth.registerTab}</span>
              </button>
            </div>
          )}

          <form
            key={isEditing ? "edit" : mode}
            onSubmit={handleSubmit}
            className="animate-tab-in mt-5 w-full space-y-3 text-left"
          >
            {(mode === "register" || isEditing) && (
              <div>
                <label className="block text-[11px] font-medium text-[#8E8E93]">
                  {dict.auth.fullNameLabel}
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    setError(null);
                  }}
                  placeholder={dict.auth.fullNamePlaceholder}
                  className="mt-1 w-full rounded-xl border border-white/12 bg-black/45 px-3.5 py-2.5 text-xs text-[#F5F5F7] placeholder-[#8E8E93]/50 outline-none transition-colors focus:border-white/40"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium text-[#8E8E93]">
                {dict.auth.usernameLabel}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError(null);
                }}
                placeholder={dict.auth.usernamePlaceholder}
                className="mt-1 w-full rounded-xl border border-white/12 bg-black/45 px-3.5 py-2.5 font-mono text-xs text-[#F5F5F7] placeholder-[#8E8E93]/50 outline-none transition-colors focus:border-white/40"
              />
            </div>

            {!isEditing && (
              <div>
                <label className="block text-[11px] font-medium text-[#8E8E93]">
                  {dict.auth.passwordLabel}
                </label>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError(null);
                    }}
                    placeholder={
                      mode === "login"
                        ? dict.auth.passwordLoginPlaceholder
                        : dict.auth.passwordRegisterPlaceholder
                    }
                    className="w-full rounded-xl border border-white/12 bg-black/45 py-2.5 pl-3.5 pr-10 text-xs text-[#F5F5F7] placeholder-[#8E8E93]/50 outline-none transition-colors focus:border-white/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E8E93] hover:text-[#F5F5F7]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4 stroke-[1.75]" />
                    ) : (
                      <Eye className="h-4 w-4 stroke-[1.75]" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {error && <p className="text-[11px] text-red-300/90">{error}</p>}

            <button
              type="submit"
              disabled={isSubmitting}
              className="glass-btn-sweep mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#070709] transition-all hover:opacity-95 active:scale-[0.98] disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin stroke-[1.75]" />
              ) : (
                <CheckCircle2 className="h-4 w-4 stroke-[1.75]" />
              )}
              <span>
                {isSubmitting
                  ? dict.auth.processing
                  : isEditing
                    ? dict.auth.saveProfile
                    : mode === "login"
                      ? dict.auth.loginButton
                      : dict.auth.registerButton}
              </span>
            </button>
          </form>
        </div>
      </SpotlightCard>
    </div>
  );
}
