"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ThemeToggle from "../components/ThemeToggle";
import WorkLedgerLogo, { WorkLedgerIcon } from "../components/WorkLedgerLogo";

export default function VerifyCertificateIndexPage() {
  const router = useRouter();
  const [certInput, setCertInput] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = certInput.trim().toUpperCase();
    if (trimmed) {
      router.push(`/verify-certificate/${encodeURIComponent(trimmed)}`);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--wl-bg)] text-[var(--wl-text)] flex flex-col justify-between p-4 sm:p-6 md:p-8">
      <header className="max-w-4xl mx-auto w-full flex items-center justify-between py-4 border-b border-[var(--wl-border)]">
        <WorkLedgerLogo variant="full" size="md" showSubtitle={true} href="/" />
        <div className="flex items-center gap-3">
          <ThemeToggle className="p-2 rounded-lg border border-[var(--wl-border)] bg-[var(--wl-surface)] hover:border-[#FF7900] text-[var(--wl-text-secondary)] hover:text-[var(--wl-text)] transition-colors cursor-pointer" />
          <Link
            href="/"
            className="text-xs text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] transition flex items-center gap-1 font-medium"
          >
            &larr; Return to Home
          </Link>
        </div>
      </header>

      <main className="max-w-xl mx-auto w-full my-12">
        <div className="bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-2xl p-8 sm:p-10 shadow-2xl text-center">
          <div className="w-16 h-16 rounded-2xl bg-[var(--wl-recessed)] border border-[#FF7900]/40 flex items-center justify-center mx-auto mb-5 shadow-lg shadow-[#FF7900]/10">
            <WorkLedgerIcon size={38} />
          </div>

          <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-[#FF7900]/10 text-[#FF8C24] border border-[#FF7900]/30 mb-3">
            PUBLIC CREDENTIAL REGISTRY
          </span>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--wl-text)] mb-2 tracking-tight">
            Verify a Certificate
          </h1>
          <p className="text-xs sm:text-sm text-[var(--wl-text-muted)] mb-8 leading-relaxed">
            Enter the unique WorkLedger certificate identifier found on any issued internship or apprenticeship certificate to verify authenticity against the institutional ledger.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="text-left">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--wl-text-secondary)] mb-2">
                Certificate Number
              </label>
              <input
                type="text"
                placeholder="e.g. WL-2026-5DA74A"
                required
                value={certInput}
                onChange={(e) => setCertInput(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text)] text-sm font-mono tracking-wider focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] transition placeholder:text-[var(--wl-text-subtle)] uppercase"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-[#FF7900] hover:bg-[#FF8C24] text-white font-bold text-sm transition shadow-lg shadow-[#FF7900]/20 cursor-pointer"
            >
              Authenticate Credential &rarr;
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[var(--wl-border)] text-[11px] text-[var(--wl-text-muted)] flex items-center justify-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#34D399]"></span>
            Real-time verification backed by tamper-evident cryptographic registry.
          </div>
        </div>
      </main>

      <footer className="max-w-4xl mx-auto w-full text-center text-xs text-[var(--wl-text-muted)] py-4 border-t border-[var(--wl-border)]">
        WorkLedger Public Credential Registry &bull; Verified Workplace Learning &amp; Academic Credit Mappings
      </footer>
    </div>
  );
}
