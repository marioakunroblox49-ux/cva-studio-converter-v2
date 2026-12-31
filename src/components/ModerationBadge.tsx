"use client";

import React from "react";
import { ShieldCheck, ShieldAlert, Clock, HelpCircle } from "lucide-react";
import type { ModerationStatus } from "@/types/audio";
import type { Dictionary } from "@/lib/i18n";

interface ModerationBadgeProps {
  dict: Dictionary;
  status?: ModerationStatus;
  reason?: string | null;
}

export function ModerationBadge({
  dict,
  status = "Unknown",
  reason,
}: ModerationBadgeProps) {
  if (status === "Approved") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300/90">
        <ShieldCheck className="h-3 w-3 stroke-[1.75]" />
        {dict.moderation.approved}
      </span>
    );
  }

  if (status === "Reviewing") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/20 bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium text-amber-200/90">
        <Clock className="h-3 w-3 stroke-[1.75]" />
        {dict.moderation.reviewing}
      </span>
    );
  }

  if (status === "Moderated / Removed") {
    return (
      <span
        title={reason || dict.moderation.defaultReason}
        className="inline-flex items-center gap-1 rounded-full border border-red-400/25 bg-red-400/15 px-2 py-0.5 text-[10px] font-medium text-red-300"
      >
        <ShieldAlert className="h-3 w-3 stroke-[1.75]" />
        {dict.moderation.moderated}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] font-medium text-[#8E8E93]">
      <HelpCircle className="h-3 w-3 stroke-[1.75]" />
      {dict.moderation.unknown}
    </span>
  );
}
