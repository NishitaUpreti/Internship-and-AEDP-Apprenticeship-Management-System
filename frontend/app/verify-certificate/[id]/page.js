"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ThemeToggle from "../../components/ThemeToggle";
import WorkLedgerLogo from "../../components/WorkLedgerLogo";

export default function VerifyCertificateDetailPage({ params: paramsPromise }) {
  const router = useRouter();
  const params = use(paramsPromise);
  const certId = params?.id ? decodeURIComponent(params.id).trim().toUpperCase() : "";

  const [loading, setLoading] = useState(Boolean(certId));
  const [certData, setCertData] = useState(null);
  const [error, setError] = useState(certId ? "" : "No certificate identifier provided.");
  const [copied, setCopied] = useState(false);
  const [searchInput, setSearchInput] = useState("");

  useEffect(() => {
    if (!certId) return;
    let isMounted = true;

    async function fetchVerification() {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
        const res = await fetch(`${apiUrl}/api/certificates/verify/${certId}`);
        const data = await res.json();

        if (isMounted) {
          if (res.ok && data.success && data.isValid) {
            setCertData(data.certificate);
          } else {
            setError(data.message || "This certificate could not be authenticated on the official WorkLedger registry.");
          }
        }
      } catch (err) {
        console.error("Verification error:", err);
        if (isMounted) {
          setError("Network error connecting to the verification registry. Please ensure services are active.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchVerification();
    return () => {
      isMounted = false;
    };
  }, [certId]);

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchInput.trim()) {
      router.push(`/verify-certificate/${encodeURIComponent(searchInput.trim().toUpperCase())}`);
    }
  };

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

  return (
    <div className="min-h-screen bg-[var(--wl-bg)] text-[var(--wl-text)] flex flex-col justify-between p-4 sm:p-6 md:p-8">
      {/* Top Header */}
      <header className="max-w-4xl mx-auto w-full flex items-center justify-between py-4 border-b border-[var(--wl-border)]">
        <WorkLedgerLogo variant="full" size="md" showSubtitle={true} href="/" />
        <div className="flex items-center gap-3">
          <ThemeToggle className="p-2 rounded-lg border border-[var(--wl-border)] bg-[var(--wl-surface)] hover:border-[#FF6B00] text-[var(--wl-text-secondary)] hover:text-[var(--wl-text)] transition-colors cursor-pointer" />
          <Link
            href="/"
            className="text-xs text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] transition flex items-center gap-1 font-medium"
          >
            ← Return to Home
          </Link>
        </div>
      </header>

      {/* Main Verification Body */}
      <main className="max-w-3xl mx-auto w-full my-8">
        {loading ? (
          <div className="bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-2xl p-12 text-center shadow-2xl flex flex-col items-center">
            <div className="w-12 h-12 border-3 border-[#FF6B00] border-t-transparent rounded-full animate-spin mb-4"></div>
            <h2 className="text-lg font-bold text-[var(--wl-text)] mb-1">Authenticating Credential...</h2>
            <p className="text-xs text-[var(--wl-text-muted)]">Querying official WorkLedger academic registry for {certId}</p>
          </div>
        ) : error || !certData ? (
          <div className="bg-[var(--wl-surface)] border border-red-500/30 rounded-2xl p-8 sm:p-10 shadow-2xl text-center">
            <div className="w-16 h-16 rounded-full bg-red-500/15 border border-red-500/40 flex items-center justify-center mx-auto mb-4 text-red-500">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>

            <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-red-500/15 text-red-500 border border-red-500/30 mb-3">
              Unverified / Not Found
            </span>

            <h1 className="text-2xl font-extrabold text-[var(--wl-text)] mb-2">Certificate Not Verified</h1>
            <p className="text-sm text-[var(--wl-text-muted)] max-w-md mx-auto mb-6">
              The credential identifier <span className="font-mono text-[var(--wl-accent-text)] font-bold">{certId}</span> could not be authenticated against the active institutional registry.
            </p>

            {/* Quick search input to verify another */}
            <form onSubmit={handleSearchSubmit} className="max-w-md mx-auto flex gap-2">
              <input
                type="text"
                placeholder="e.g. WL-2026-XXXXXX"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text)] text-sm focus:outline-none focus:border-[#FF6B00]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#FF6B00] hover:bg-[#FF6B00]/90 text-white text-sm font-semibold transition"
              >
                Verify
              </button>
            </form>
          </div>
        ) : (
          <div className="bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-2xl shadow-2xl overflow-hidden">
            {/* Authenticated Banner */}
            <div className="bg-emerald-500/10 border-b border-emerald-500/30 px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center text-emerald-500 shrink-0">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-500 block">
                    OFFICIAL CREDENTIAL REGISTRY
                  </span>
                  <h2 className="text-base font-extrabold text-[var(--wl-text)]">
                    Verified Authentic Certificate
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-[var(--wl-recessed)] text-[var(--wl-accent-text)] border border-[#FF6B00]/40">
                  {certData.certificateNumber}
                </span>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                  {certData.status}
                </span>
              </div>
            </div>

            {/* Recipient Information Card */}
            <div className="p-6 sm:p-8">
              <div className="text-center pb-6 border-b border-[var(--wl-border)]">
                <span className="text-xs uppercase font-bold text-[var(--wl-accent-text)] tracking-widest block mb-1">
                  CREDENTIAL HOLDER
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--wl-text)] tracking-tight">
                  {certData.studentName}
                </h1>
                <p className="text-xs text-[var(--wl-text-muted)] mt-1">
                  Registration No: <span className="text-[var(--wl-text)] font-mono font-semibold">{certData.registrationNumber}</span>
                  {certData.department && (
                    <span> • Department: <span className="text-[var(--wl-text)]">{certData.department}</span></span>
                  )}
                </p>
              </div>

              {/* Internship Achievement Narrative */}
              <div className="my-6 p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-center">
                <p className="text-xs text-[var(--wl-text-muted)]">Has successfully completed accredited industry learning as</p>
                <h3 className="text-lg font-bold mt-1 text-[var(--wl-accent-text)]">
                  {certData.internshipTitle}
                </h3>
                <p className="text-xs text-[var(--wl-text-muted)] mt-1">
                  Partner Organization: <span className="text-[var(--wl-text)] font-semibold">{certData.employerName}</span>
                </p>
              </div>

              {/* Verified Metrics Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-6">
                <div className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-center">
                  <span className="text-2xl font-black text-[var(--wl-text)] block">
                    {certData.totalHoursVerified}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--wl-text-muted)] mt-1 block">
                    Verified Hours
                  </span>
                  <span className="text-[9px] text-emerald-500">Supervisor Validated</span>
                </div>

                <div className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-center">
                  <span className="text-2xl font-black text-[#FF6B00] block">
                    {certData.creditsEarned}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--wl-text-muted)] mt-1 block">
                    NEP Academic Credits
                  </span>
                  <span className="text-[9px] text-[var(--wl-accent-text)]">Faculty Endorsed</span>
                </div>

                <div className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-center">
                  <span className="text-2xl font-black text-[var(--wl-text)] block">
                    {certData.evaluationScore > 0 ? `${certData.evaluationScore}/100` : "Pass"}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--wl-text-muted)] mt-1 block">
                    Evaluation Score
                  </span>
                  <span className="text-[9px] text-[var(--wl-text-muted)]">Standard Rubric Rating</span>
                </div>
              </div>

              {/* Signatory & Issuance Details */}
              <div className="pt-4 border-t border-[var(--wl-border)] flex flex-col sm:flex-row items-center justify-between text-xs text-[var(--wl-text-muted)] gap-4">
                <div>
                  <p>
                    <span className="font-semibold text-[var(--wl-text)]">Issued On:</span>{" "}
                    {new Date(certData.issuedAt).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric"
                    })}
                  </p>
                  <p className="mt-0.5">
                    <span className="font-semibold text-[var(--wl-text)]">Authorized By:</span>{" "}
                    {certData.signatoryName || "Placement Directorate"} ({certData.signatoryDesignation || "Official Signatory"})
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="px-3.5 py-2 rounded-xl bg-[var(--wl-recessed)] hover:bg-[var(--wl-surface-alt)] border border-[var(--wl-border)] text-xs font-semibold text-[var(--wl-text)] transition flex items-center gap-1.5"
                  >
                    <svg className="w-3.5 h-3.5 text-[#FF6B00]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                    </svg>
                    {copied ? "Link Copied!" : "Copy Verification Link"}
                  </button>

                  <a
                    href={`${apiUrl}/api/certificates/${certData.certificateNumber}/download`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-[#FF6B00] hover:bg-[#FF6B00]/90 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-lg shadow-[#FF6B00]/20"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Download Official PDF
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="max-w-4xl mx-auto w-full text-center text-xs text-[var(--wl-text-muted)] py-4 border-t border-[var(--wl-border)]">
        WorkLedger Public Credential Registry • Verified Workplace Learning &amp; Academic Credit Mappings
      </footer>
    </div>
  );
}
