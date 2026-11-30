"use client";

import React from "react";
import Link from "next/link";

/**
 * WorkLedger Custom Brand Symbol (Graduation Cap + Verification Checkmark)
 * Transformed to institutional dark charcoal with vivid orange accent
 */
export function WorkLedgerIcon({ size = 36, className = "" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wlCompCapTop" x1="4" y1="5" x2="44" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF7900" />
          <stop offset="100%" stopColor="#FFA043" />
        </linearGradient>
        <linearGradient id="wlCompCapLeft" x1="4" y1="15" x2="24" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D96300" />
          <stop offset="100%" stopColor="#FF7900" />
        </linearGradient>
        <linearGradient id="wlCompCheck" x1="22" y1="33" x2="35" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF8C24" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
      </defs>

      {/* Skull Cap Band / Lower Base */}
      <path
        d="M12 21.5V27.5C12 32.2 16.8 35.8 24 35.8C31.2 35.8 36 32.2 36 27.5V21.5"
        fill="#171717"
        stroke="#303030"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Inner Depth Shadow */}
      <path
        d="M12.5 22C15.5 25.2 24 26.8 24 26.8C24 26.8 32.5 25.2 35.5 22V27.2C35.5 31.2 31 34.2 24 34.2C17 34.2 12.5 31.2 12.5 27.2V22Z"
        fill="#0A0A0A"
      />

      {/* Graduation Cap Rhombus (Right Facet) */}
      <polygon points="24,5 44,15 24,24.5" fill="url(#wlCompCapTop)" />

      {/* Graduation Cap Rhombus (Left Facet) */}
      <polygon points="24,5 4,15 24,24.5" fill="url(#wlCompCapLeft)" />

      {/* Subtle Rim Light */}
      <path d="M4 15L24 24.5L44 15" stroke="#FFFFFF" strokeWidth="0.8" strokeOpacity="0.5" />

      {/* Mortarboard Button */}
      <ellipse cx="24" cy="14.8" rx="2" ry="1.2" fill="#FFFFFF" />

      {/* Tassel Cord & Hanging Fob in Vivid Orange */}
      <path
        d="M24 14.8C18 15.2 6.5 17.5 5.5 21.5V30"
        stroke="#FFB36B"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="5.5" cy="30" r="1.6" fill="#FFA043" />

      {/* Prominent Integrated Verification Checkmark Badge */}
      <circle cx="28" cy="28.5" r="9.5" fill="#111111" stroke="#FF7900" strokeWidth="1.6" />
      <path
        d="M22.5 28.5L26.5 32.5L34 23.5"
        stroke="url(#wlCompCheck)"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Reusable WorkLedger Brand Logo Component
 */
export default function WorkLedgerLogo({
  variant = "full", // "full" | "compact" | "icon"
  size = "md",      // "sm" | "md" | "lg" | "xl"
  showSubtitle = true,
  showTagline = false,
  href = "/",
  className = "",
  asLink = true,
}) {
  const pixelSizes = {
    sm: 28,
    md: 36,
    lg: 44,
    xl: 54,
  };

  const textSizes = {
    sm: { name: "text-sm", sub: "text-[8px]" },
    md: { name: "text-base", sub: "text-[9px]" },
    lg: { name: "text-xl", sub: "text-[10px]" },
    xl: { name: "text-2xl", sub: "text-xs" },
  };

  const iconPx = pixelSizes[size] || pixelSizes.md;
  const currentText = textSizes[size] || textSizes.md;

  const content = (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <WorkLedgerIcon size={iconPx} />

      {variant !== "icon" && (
        <div className="flex flex-col text-left leading-none">
          <span className={`${currentText.name} font-extrabold tracking-tight text-[var(--wl-text)] flex items-center`}>
            Work<span className="text-[#FF7900]">Ledger</span>
          </span>

          {variant === "full" && showSubtitle && (
            <span className={`${currentText.sub} font-semibold uppercase tracking-[0.14em] text-[var(--wl-text-muted)] mt-1 block`}>
              INSTITUTIONAL APPRENTICESHIP &amp; CREDIT MANAGEMENT
            </span>
          )}

          {showTagline && (
            <span className="text-[10px] text-[#FF7900] font-medium tracking-wide mt-0.5 block">
              Verified Work. Earned Credit.
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (asLink && href) {
    return (
      <Link href={href} className="group inline-flex items-center focus:outline-none select-none">
        {content}
      </Link>
    );
  }

  return content;
}
