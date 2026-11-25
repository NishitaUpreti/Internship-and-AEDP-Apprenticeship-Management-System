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
    <div className="min-h-screen bg-[#101D2C] text-white flex flex-col justify-between p-4 sm:p-6 md:p-8">
      <header className="max-w-4xl mx-auto w-full flex items-center justify-between py-4 border-b border-[#293746]">
        <WorkLedgerLogo variant="full" size="md" showSubtitle={true} href="/" />
        <Link
          href="/"
          className="text-xs text-[#A8BBCB] hover:text-white transition flex items-center gap-1 font-medium"
        >
          ← Return to Home
        </Link>
      </header>

      <main className="max-w-xl mx-auto w-full my-12">
        <div className="bg-[#18232F] border border-[#293746] rounded-2xl p-8 sm:p-10 shadow-2xl text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#101D2C] border border-teal-500/40 flex items-center justify-center mx-auto mb-5 shadow-lg shadow-teal-500/10">
            <WorkLedgerIcon size={38} />
          </div>

          <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-teal-900/40 text-[#55D6D0] border border-teal-500/30 mb-3">
            PUBLIC CREDENTIAL REGISTRY
          </span>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-white mb-2">
            Verify a Certificate
          </h1>
          <p className="text-xs sm:text-sm text-[#A8BBCB] mb-8 leading-relaxed">
            Enter the unique WorkLedger certificate identifier found on any issued internship or apprenticeship certificate to verify authenticity against the institutional ledger.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="text-left">
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-300 mb-2">
                Certificate Number
              </label>
              <input
                type="text"
                placeholder="e.g. WL-2026-5DA74A"
                required
                value={certInput}
                onChange={(e) => setCertInput(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#101D2C] border border-[#293746] text-white text-sm font-mono tracking-wider focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition placeholder-gray-500 uppercase"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white font-bold text-sm transition shadow-lg shadow-teal-600/20"
            >
              Authenticate Credential
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[#293746]/80 text-[11px] text-[#A8BBCB] flex items-center justify-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            Real-time verification backed by tamper-evident cryptographic registry.
          </div>
        </div>
      </main>

      <footer className="max-w-4xl mx-auto w-full text-center text-xs text-[#A8BBCB] py-4 border-t border-[#293746]">
        WorkLedger Public Credential Registry • Verified Workplace Learning &amp; Academic Credit Mappings
      </footer>
    </div>
  );
}
