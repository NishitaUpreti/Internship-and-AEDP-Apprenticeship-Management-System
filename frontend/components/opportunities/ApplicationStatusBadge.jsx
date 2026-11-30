"use client";

import React from "react";

export const STATUS_CONFIG = {
  APPLIED: {
    label: "Applied",
    classes: "bg-sky-500/15 text-sky-500 border-sky-500/30",
    dot: "bg-sky-500"
  },
  UNDER_REVIEW: {
    label: "Under Review",
    classes: "bg-amber-500/15 text-amber-500 border-amber-500/30",
    dot: "bg-amber-500"
  },
  SHORTLISTED: {
    label: "Shortlisted",
    classes: "bg-purple-500/15 text-purple-500 border-purple-500/30",
    dot: "bg-purple-500"
  },
  OFFERED: {
    label: "Offer Extended",
    classes: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
    dot: "bg-emerald-500"
  },
  REJECTED: {
    label: "Not Selected",
    classes: "bg-rose-500/15 text-rose-500 border-rose-500/30",
    dot: "bg-rose-500"
  },
  WITHDRAWN: {
    label: "Withdrawn",
    classes: "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)] border-[var(--wl-border)]",
    dot: "bg-[var(--wl-text-muted)]"
  }
};

export default function ApplicationStatusBadge({ status }) {
  const normalized = (status || "APPLIED").toUpperCase();
  const config = STATUS_CONFIG[normalized] || {
    label: normalized,
    classes: "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)] border-[var(--wl-border)]",
    dot: "bg-[var(--wl-text-muted)]"
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tracking-wide border ${config.classes}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}
