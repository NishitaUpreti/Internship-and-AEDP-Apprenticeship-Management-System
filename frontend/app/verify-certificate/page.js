"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
    <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F5] flex flex-col justify-between p-4 sm:p-6 md:p-8">
      <header className="max-w-4xl mx-auto w-full flex items-center justify-between py-4 border-b border-[#303030]">
        <WorkLedgerLogo variant="full" size="md" showSubtitle={true} href="/" />
        <Link
          href="/"
          className="text-xs text-[#A1A1A1] hover:text-[#F5F5F5] transition flex items-center gap-1 font-medium"
        >
          &larr; Return to Home
        </Link>
      </header>

      <main className="max-w-xl mx-auto w-full my-12">
        <div className="bg-[#171717] border border-[#303030] rounded-3xl p-8 sm:p-10 shadow-2xl text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#111111] border border-[#FF7900]/40 flex items-center justify-center mx-auto mb-5 shadow-lg shadow-[#FF7900]/10">
            <WorkLedgerIcon size={38} />
          </div>

          <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-[#FF7900]/10 text-[#FF8C24] border border-[#FF7900]/30 mb-3">
            PUBLIC CREDENTIAL REGISTRY
          </span>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F5F5F5] mb-2 tracking-tight">
            Verify a Certificate
          </h1>
          <p className="text-xs sm:text-sm text-[#A1A1A1] mb-8 leading-relaxed">
            Enter the unique WorkLedger certificate identifier found on any issued internship or apprenticeship certificate to verify authenticity against the institutional ledger.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="text-left">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-2">
                Certificate Number
              </label>
              <input
                type="text"
                placeholder="e.g. WL-2026-5DA74A"
                required
                value={certInput}
                onChange={(e) => setCertInput(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-[#303030] text-white text-sm font-mono tracking-wider focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] transition placeholder-[#707070] uppercase"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-[#FF7900] hover:bg-[#FF8C24] text-white font-bold text-sm transition shadow-lg shadow-[#FF7900]/20"
            >
              Authenticate Credential &rarr;
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[#262626] text-[11px] text-[#A1A1A1] flex items-center justify-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#34D399]"></span>
            Real-time verification backed by tamper-evident cryptographic registry.
          </div>
        </div>
      </main>

      <footer className="max-w-4xl mx-auto w-full text-center text-xs text-[#707070] py-4 border-t border-[#303030]">
        WorkLedger Public Credential Registry &bull; Verified Workplace Learning &amp; Academic Credit Mappings
      </footer>
    </div>
  );
}
