"use client";

import React, { useState } from "react";
import {
  KeyRound,
  Eye,
  EyeOff,
  User,
  Users,
  CheckCircle2,
  AlertCircle,
  Loader2,
  PlugZap,
  ShieldAlert,
  Plus,
  Pencil,
  Trash2,
  Check,
} from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import type {
  ConnectionTestResult,
  OwnerType,
  RobloxApiProfile,
  RobloxSettings,
} from "@/types/audio";
import type { Dictionary } from "@/lib/i18n";

interface ApiSettingsPanelProps {
  dict: Dictionary;
  profiles: RobloxApiProfile[];
  activeProfileId: string | null;
  settings: RobloxSettings;
  onSaveProfile: (data: {
    id?: string;
    label: string;
    apiKey: string;
    ownerType: OwnerType;
    ownerId: string;
  }) => void;
  onSwitchProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
  onProfileTestResult: (
    profileId: string,
    result: ConnectionTestResult
  ) => void;
  onChangeConcurrency: (concurrency: 1 | 2 | 3 | 4 | 5, delayMs: number) => void;
  testResult: ConnectionTestResult | null;
}

function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return "----";
  if (trimmed.length <= 6) return "******";
  return `••••${trimmed.slice(-4)}`;
}

export function ApiSettingsPanel({
  dict,
  profiles,
  activeProfileId,
  settings,
  onSaveProfile,
  onSwitchProfile,
  onDeleteProfile,
  onProfileTestResult,
  onChangeConcurrency,
  testResult,
}: ApiSettingsPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [ownerType, setOwnerType] = useState<OwnerType>("user");
  const [ownerId, setOwnerId] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [replacingKey, setReplacingKey] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [testingId, setTestingId] = useState<string | null>(null);

  const editingProfile = editingId
    ? (profiles.find((p) => p.id === editingId) ?? null)
    : null;
  const editingHasServerKey = Boolean(
    editingProfile && (editingProfile.hasApiKey || editingProfile.maskedApiKey)
  );

  const resetForm = () => {
    setEditingId(null);
    setLabel("");
    setApiKey("");
    setOwnerType("user");
    setOwnerId("");
    setShowKey(false);
    setReplacingKey(false);
  };

  const startEdit = (profile: RobloxApiProfile) => {
    setEditingId(profile.id);
    setLabel(profile.label);
    setApiKey("");
    setOwnerType(profile.ownerType);
    setOwnerId(profile.ownerId);
    setShowKey(false);
    setReplacingKey(false);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const canKeepExistingKey = Boolean(
      editingId && editingHasServerKey && !replacingKey && !apiKey.trim()
    );
    if ((!apiKey.trim() && !canKeepExistingKey) || !ownerId.trim()) return;
    const finalLabel =
      label.trim() ||
      (ownerType === "group"
        ? `Group ${ownerId.trim()}`
        : `User ${ownerId.trim()}`);

    onSaveProfile({
      id: editingId ?? undefined,
      label: finalLabel,
      apiKey: apiKey.trim(),
      ownerType,
      ownerId: ownerId.trim(),
    });
    resetForm();
  };

  const handleTestProfile = async (profile: RobloxApiProfile) => {
    setTestingId(profile.id);
    try {
      const res = await fetch("/api/roblox/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId: profile.id,
          apiKey: profile.apiKey || undefined,
        }),
      });
      const data = (await res.json()) as ConnectionTestResult;
      onProfileTestResult(profile.id, data);
    } catch (err) {
      onProfileTestResult(profile.id, {
        ok: false,
        status: 500,
        message: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setTestingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Saved Profiles List */}
      <SpotlightCard className="p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
              <h3 className="text-sm font-semibold text-[#F5F5F7]">
                {dict.settings.profilesTitle}
              </h3>
              <span className="tabular-nums rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-[#8E8E93]">
                {profiles.length}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#8E8E93]">
              {dict.settings.subtitle}
            </p>
          </div>
        </div>

        {testResult && (
          <div
            className={`mb-5 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs ${
              testResult.ok
                ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-200"
                : "border-red-400/20 bg-red-400/10 text-red-200"
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.75]" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 stroke-[1.75]" />
            )}
            <span>{testResult.message}</span>
          </div>
        )}

        {profiles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-black/20 py-10 text-center text-xs text-[#8E8E93]">
            {dict.settings.noProfiles}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {profiles.map((profile) => {
              const isActive = profile.id === activeProfileId;
              const isRevealed = Boolean(revealedIds[profile.id]);
              const isTestingThis = testingId === profile.id;

              return (
                <div
                  key={profile.id}
                  className={`rounded-xl border p-4 transition-all ${
                    isActive
                      ? "border-white/35 bg-white/[0.06]"
                      : "border-white/10 bg-black/25 hover:border-white/20"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#F5F5F7]">
                          {profile.label}
                        </span>
                        <span className="rounded-md border border-white/15 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#F5F5F7]">
                          {profile.ownerType}
                        </span>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#070709]">
                            <Check className="h-2.5 w-2.5 stroke-[2.25]" />
                            {dict.settings.activeBadge}
                          </span>
                        )}
                        {profile.isConnected && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300/90">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                            {dict.settings.connectedBadge}
                          </span>
                        )}
                      </div>

                      <div className="tabular-nums mt-1.5 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#8E8E93]">
                        {profile.ownerName && (
                          <span className="font-sans font-medium text-[#F5F5F7]">
                            {profile.ownerName}
                          </span>
                        )}
                        <span>ID: {profile.ownerId}</span>
                        <span className="inline-flex items-center gap-1.5">
                          Key:{" "}
                          <span className="text-[#F5F5F7]">
                            {profile.apiKey
                              ? isRevealed
                                ? profile.apiKey
                                : maskApiKey(profile.apiKey)
                              : profile.maskedApiKey || "••••••••"}
                          </span>
                          {profile.apiKey ? (
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedIds((prev) => ({
                                  ...prev,
                                  [profile.id]: !prev[profile.id],
                                }))
                              }
                              className="text-[#8E8E93] hover:text-[#F5F5F7]"
                            >
                              {isRevealed ? (
                                <EyeOff className="h-3 w-3 stroke-[1.75]" />
                              ) : (
                                <Eye className="h-3 w-3 stroke-[1.75]" />
                              )}
                            </button>
                          ) : (
                            <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.2 font-sans text-[10px] text-[#8E8E93]">
                              AES-256
                            </span>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/8 pt-3">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => onSwitchProfile(profile.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFFFFF] px-3 py-1.5 text-[11px] font-semibold text-[#070709] transition-opacity hover:opacity-90"
                      >
                        <Check className="h-3 w-3 stroke-[2]" />
                        {dict.settings.switchBtn}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isTestingThis}
                      onClick={() => handleTestProfile(profile)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-[#F5F5F7] hover:border-white/30 disabled:opacity-40"
                    >
                      {isTestingThis ? (
                        <Loader2 className="h-3 w-3 animate-spin stroke-[1.75]" />
                      ) : (
                        <PlugZap className="h-3 w-3 stroke-[1.75]" />
                      )}
                      {dict.settings.testConnection}
                    </button>

                    <button
                      type="button"
                      onClick={() => startEdit(profile)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-[#8E8E93] hover:border-white/25 hover:text-[#F5F5F7]"
                    >
                      <Pencil className="h-3 w-3 stroke-[1.75]" />
                      {dict.settings.editBtn}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteProfile(profile.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-[#8E8E93] hover:border-red-400/30 hover:text-red-300"
                    >
                      <Trash2 className="h-3 w-3 stroke-[1.75]" />
                      {dict.settings.deleteBtn}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SpotlightCard>

      {/* Add / Edit Profile Form + Concurrency */}
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <SpotlightCard className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#F5F5F7] stroke-[1.75]" />
              <h3 className="text-sm font-semibold text-[#F5F5F7]">
                {editingId
                  ? dict.settings.formEditTitle
                  : dict.settings.formAddTitle}
              </h3>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-[#8E8E93] hover:text-[#F5F5F7]"
              >
                {dict.settings.cancelEdit}
              </button>
            )}
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#F5F5F7]">
                {dict.settings.profileLabel}
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={dict.settings.profileLabelPlaceholder}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-xs text-[#F5F5F7] placeholder-[#8E8E93]/60 outline-none focus:border-white/30"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F5F5F7]">
                {dict.settings.apiKeyLabel}
              </label>
              {editingId && editingHasServerKey && !replacingKey ? (
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/[0.03] px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2 font-mono text-[#F5F5F7]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 stroke-[1.75]" />
                    <span>
                      {editingProfile?.maskedApiKey || "••••••••"}
                    </span>
                    <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-sans text-[10px] text-[#8E8E93]">
                      Tersimpan di Server
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplacingKey(true)}
                    className="rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-[#F5F5F7] transition-colors hover:border-white/30"
                  >
                    Ganti API Key
                  </button>
                </div>
              ) : (
                <div className="relative mt-1.5">
                  <input
                    type={showKey ? "text" : "password"}
                    required={!editingHasServerKey || replacingKey}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={dict.settings.apiKeyPlaceholder}
                    className="w-full rounded-xl border border-white/10 bg-black/40 py-2.5 pl-3.5 pr-10 font-mono text-xs text-[#F5F5F7] placeholder-[#8E8E93]/60 outline-none focus:border-white/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8E93] hover:text-[#F5F5F7]"
                  >
                    {showKey ? (
                      <EyeOff className="h-4 w-4 stroke-[1.75]" />
                    ) : (
                      <Eye className="h-4 w-4 stroke-[1.75]" />
                    )}
                  </button>
                </div>
              )}
              <p className="mt-1.5 text-[11px] text-[#8E8E93]">
                {dict.settings.permissionsHint}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#F5F5F7]">
                  {dict.settings.ownerTypeLabel}
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOwnerType("user")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-all ${
                      ownerType === "user"
                        ? "border-white bg-[#FFFFFF] text-[#070709]"
                        : "border-white/10 bg-white/[0.02] text-[#8E8E93] hover:border-white/25 hover:text-[#F5F5F7]"
                    }`}
                  >
                    <User className="h-3.5 w-3.5 stroke-[1.75]" />
                    User
                  </button>

                  <button
                    type="button"
                    onClick={() => setOwnerType("group")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-all ${
                      ownerType === "group"
                        ? "border-white bg-[#FFFFFF] text-[#070709]"
                        : "border-white/10 bg-white/[0.02] text-[#8E8E93] hover:border-white/25 hover:text-[#F5F5F7]"
                    }`}
                  >
                    <Users className="h-3.5 w-3.5 stroke-[1.75]" />
                    Group
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#F5F5F7]">
                  {ownerType === "user"
                    ? dict.settings.userIdLabel
                    : dict.settings.groupIdLabel}
                </label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  value={ownerId}
                  onChange={(e) =>
                    setOwnerId(e.target.value.replace(/[^0-9]/g, ""))
                  }
                  placeholder={ownerType === "user" ? "123456789" : "98765432"}
                  className="tabular-nums mt-1.5 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2 font-mono text-xs text-[#F5F5F7] outline-none focus:border-white/30"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={
                (!apiKey.trim() &&
                  !(editingId && editingHasServerKey && !replacingKey)) ||
                !ownerId.trim()
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#070709] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <CheckCircle2 className="h-4 w-4 stroke-[1.75]" />
              {editingId ? "Simpan Perubahan" : dict.settings.saveAndActivate}
            </button>
          </form>
        </SpotlightCard>

        {/* Concurrency & Security Notice */}
        <SpotlightCard className="flex flex-col justify-between p-5 sm:p-6">
          <div>
            <label className="block text-xs font-semibold text-[#F5F5F7]">
              {dict.settings.concurrencyLabel}
            </label>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {([1, 2, 3, 4, 5] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => onChangeConcurrency(level, settings.delayMs)}
                  className={`tabular-nums rounded-xl border py-2 text-xs font-semibold transition-all ${
                    settings.concurrency === level
                      ? "border-white bg-[#FFFFFF] text-[#070709]"
                      : "border-white/10 bg-white/[0.02] text-[#8E8E93] hover:border-white/25 hover:text-[#F5F5F7]"
                  }`}
                >
                  {level}x
                </button>
              ))}
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between text-xs">
                <label className="text-[#8E8E93]">
                  {dict.settings.delayLabel}
                </label>
                <span className="tabular-nums font-mono text-[#F5F5F7]">
                  {settings.delayMs} ms
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={3000}
                step={100}
                value={settings.delayMs}
                onChange={(e) =>
                  onChangeConcurrency(
                    settings.concurrency,
                    Number(e.target.value)
                  )
                }
                className="mt-2.5 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-white"
              />
            </div>
          </div>

          <div className="mt-6 space-y-2 rounded-xl border border-white/8 bg-black/25 p-3.5 text-[11px] text-[#8E8E93]">
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F5F5F7] stroke-[1.75]" />
              <span>{dict.settings.securityNotice}</span>
            </div>
            <p>{dict.settings.saveNotice}</p>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
}
