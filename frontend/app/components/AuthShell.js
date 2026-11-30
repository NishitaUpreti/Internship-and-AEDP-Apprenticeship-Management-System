"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ThemeToggle from "./ThemeToggle";

/**
 * Framed editorial shell shared by `/login` and `/signup`.
 */
export default function AuthShell({
  headerTag,
  headerSub,
  sessionTag,
  headline,
  bandLabel,
  hashLabel,
  footerLeft,
  children,
}) {
  return (
    <div className="wl-theme-root wl-dot-bg min-h-screen flex flex-col items-center justify-center px-4 py-8 sm:px-6 lg:px-8 text-[var(--wl-text)] font-[Inter_Tight,ui-sans-serif,system-ui,sans-serif] antialiased">
      <div className="w-full max-w-5xl rounded-2xl border border-[var(--wl-border)] bg-[var(--wl-bg)] shadow-2xl overflow-hidden flex flex-col">
        {/* Top Protocol Bar */}
        <header className="px-6 py-4 border-b border-[var(--wl-border)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-[10px] font-mono uppercase tracking-[0.22em]">
            <span className="w-2 h-2 rounded-full bg-[#FF7900]" />
            <span className="font-bold text-[var(--wl-text)]">{headerTag}</span>
            <span className="hidden sm:inline text-[var(--wl-text-muted)]">{headerSub}</span>
          </div>

          <div className="flex items-center gap-4 text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--wl-text-muted)]">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 hover:text-[var(--wl-text)] transition-colors"
            >
              <ArrowLeft size={12} />
              <span>Home</span>
            </Link>
            <span className="hidden sm:inline text-[var(--wl-text-subtle)]">{sessionTag}</span>
            <ThemeToggle className="p-2 rounded-lg border border-[var(--wl-border)] bg-[var(--wl-surface)] hover:border-[#FF7900] text-[var(--wl-text-secondary)] hover:text-[var(--wl-text)] transition-colors cursor-pointer" />
          </div>
        </header>

        {/* Main Split Body with Orange Band */}
        <div className="relative px-6 py-10 sm:px-10 sm:py-12">
          {/* Orange horizontal accent band behind lower-right card */}
          <div
            aria-hidden="true"
            className="hidden lg:flex items-end justify-between absolute right-0 bottom-24 left-[28%] h-44 bg-[#FF7900] px-4 py-3 z-0"
          >
            <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-[#141414]/85 font-semibold">
              {bandLabel}
            </span>
            <span
              className="text-[9px] font-mono uppercase tracking-[0.22em] text-[#141414]/85 font-semibold self-center"
              style={{ writingMode: "vertical-rl" }}
            >
              2026 • AEDP VERIFIED
            </span>
          </div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
            {/* Left Editorial Column */}
            <div className="lg:col-span-5 flex flex-col justify-between lg:min-h-[420px]">
              <div>
                <h1 className="text-6xl sm:text-7xl font-bold tracking-[-0.04em] leading-none text-[var(--wl-hero-text)]">
                  {headline}
                </h1>
                <p className="mt-4 text-[10px] font-mono uppercase tracking-[0.18em] leading-relaxed text-[var(--wl-text-muted)] max-w-xs">
                  Experiential credit allocation protocol for accredited institutions &amp; enterprise.
                </p>
              </div>

              <div className="mt-10 lg:mt-0 pt-5 border-t border-[var(--wl-border)] max-w-[200px]">
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] font-bold text-[var(--wl-text)]">
                  Entry Portal
                </p>
                <p className="mt-1 text-[9px] font-mono uppercase tracking-[0.18em] text-[var(--wl-text-subtle)]">
                  Secure Credential Registry
                </p>
              </div>
            </div>

            {/* Right Floating Form Box */}
            <div className="lg:col-span-7 flex justify-center lg:justify-end">
              {children}
            </div>
          </div>
        </div>

        {/* Bottom Frame Hash Bar */}
        <footer className="px-6 py-3 border-t border-[var(--wl-border)] flex flex-wrap items-center justify-between gap-2 text-[9px] font-mono uppercase tracking-[0.2em] text-[var(--wl-text-subtle)]">
          <span>{hashLabel}</span>
          <span>Public Key Cryptography // ED25519</span>
        </footer>
      </div>

      {/* Outer Caption Bar */}
      <div className="w-full max-w-5xl mt-4 px-2 flex flex-wrap items-center justify-between gap-2 text-[9px] font-mono uppercase tracking-[0.22em] text-[var(--wl-text-subtle)]">
        <span>{footerLeft}</span>
        <span>&copy; {new Date().getFullYear()} WorkLedger • Verified Work</span>
      </div>
    </div>
  );
}
