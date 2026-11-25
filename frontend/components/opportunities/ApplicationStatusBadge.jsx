"use client";

import React from "react";

export const STATUS_CONFIG = {
  APPLIED: {
    label: "Applied",
    classes: "bg-sky-950/60 text-sky-400 border-sky-800/60",
    dot: "bg-sky-400"
  },
  UNDER_REVIEW: {
    label: "Under Review",
    classes: "bg-amber-950/60 text-amber-400 border-amber-800/60",
    dot: "bg-amber-400"
  },
  SHORTLISTED: {
    label: "Shortlisted",
    classes: "bg-purple-950/60 text-purple-400 border-purple-800/60",
    dot: "bg-purple-400"
  },
  OFFERED: {
    label: "Offer Extended",
    classes: "bg-emerald-950/60 text-emerald-400 border-emerald-800/60",
    dot: "bg-emerald-400"
  },
  REJECTED: {
    label: "Not Selected",
    classes: "bg-rose-950/60 text-rose-400 border-rose-800/60",
    dot: "bg-rose-400"
  },
  WITHDRAWN: {
    label: "Withdrawn",
    classes: "bg-neutral-800/80 text-neutral-400 border-neutral-700/60",
    dot: "bg-neutral-500"
  }
};

export default function ApplicationStatusBadge({ status }) {
  const normalized = (status || "APPLIED").toUpperCase();
  const config = STATUS_CONFIG[normalized] || {
    label: normalized,
    classes: "bg-neutral-800/80 text-neutral-400 border-neutral-700/60",
    dot: "bg-neutral-400"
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
