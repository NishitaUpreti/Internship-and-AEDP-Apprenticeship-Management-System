"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import ThemeToggle from "../components/ThemeToggle";
import { WorkLedgerIcon } from "../components/WorkLedgerLogo";

function ActivationForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [isLoadingDetails, setIsLoadingDetails] = useState(true);
  const [invitationData, setInvitationData] = useState(null);
  const [loadError, setLoadError] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");

  useEffect(() => {
    async function fetchInvitationDetails() {
      if (!token) {
        setLoadError("No invitation token provided. Please click the activation link from your email.");
        setIsLoadingDetails(false);
        return;
      }

      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
        const response = await fetch(`${apiUrl}/api/auth/invitation-details?token=${encodeURIComponent(token)}`);
        const data = await response.json();

        if (!response.ok) {
          setLoadError(data.message || "Invalid or expired invitation token.");
          return;
        }

        setInvitationData(data);
      } catch (err) {
        console.error("Failed to fetch invitation details:", err);
        setLoadError("Network error: Could not reach the server to verify your invitation.");
      } finally {
        setIsLoadingDetails(false);
      }
    }

    fetchInvitationDetails();
  }, [token]);

  const handleActivate = async (e) => {
    e.preventDefault();
    setSubmitError("");
    setSubmitSuccess("");

    if (!password || password.length < 6) {
      setSubmitError("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setSubmitError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
      const response = await fetch(`${apiUrl}/api/auth/activate-account`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          password,
          confirmPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setSubmitError(data.message || "Failed to activate account.");
        return;
      }

      setSubmitSuccess("Account activated successfully! Redirecting to your workspace...");

      if (data.token) {
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        window.dispatchEvent(new Event("p15_user_changed"));
      }

      setTimeout(() => {
        const userRole = data.user?.role || invitationData?.role;
        if (userRole === "EMPLOYER_ADMIN") {
          router.push("/employer");
        } else if (userRole === "FACULTY_SUPERVISOR") {
          router.push("/faculty");
        } else if (userRole === "INDUSTRY_SUPERVISOR") {
          router.push("/supervisor");
        } else {
          router.push("/login");
        }
      }, 1500);
    } catch (err) {
      console.error("Activation error:", err);
      setSubmitError("Network error: Failed to reach the server. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const roleLabels = {
    EMPLOYER_ADMIN: "Employer Administrator",
    INDUSTRY_SUPERVISOR: "Industry Supervisor",
    FACULTY_SUPERVISOR: "Faculty Supervisor",
    STUDENT: "Student",
    ADMIN: "Administrator",
  };

  return (
    <div className="wl-dot-bg min-h-screen flex items-center justify-center p-4 text-[var(--wl-text)]">
      <div className="bg-[var(--wl-auth-card)] backdrop-blur-xl p-8 rounded-2xl w-full max-w-lg my-8 shadow-2xl border border-[var(--wl-border)] relative">
        <div className="absolute top-5 right-5">
          <ThemeToggle className="p-2 rounded-lg border border-[var(--wl-border)] bg-[var(--wl-surface)] hover:border-[#FF6B00] text-[var(--wl-text-secondary)] hover:text-[var(--wl-text)] transition-colors cursor-pointer" />
        </div>

        {/* Platform Branding */}
        <div className="flex flex-col items-center mb-6">
          <Link href="/" className="flex items-center gap-2.5 mb-2 group">
            <WorkLedgerIcon size={34} className="group-hover:scale-105 transition-transform" />
            <span className="text-[var(--wl-text)] text-2xl font-extrabold tracking-tight">
              Work<span className="text-[#FF6B00]">Ledger</span>
            </span>
          </Link>
          <h1 className="text-[var(--wl-text)] text-xl font-bold text-center mt-1">Activate Your Account</h1>
          <p className="text-[var(--wl-text-muted)] text-xs text-center mt-0.5">
            Institutional Access &amp; Credential Setup
          </p>
        </div>

        {/* Loading State */}
        {isLoadingDetails && (
          <div className="py-12 flex flex-col items-center justify-center space-y-3">
            <span className="w-8 h-8 border-2 border-[#FF6B00] border-t-transparent rounded-full animate-spin"></span>
            <p className="text-xs text-[var(--wl-text-secondary)]">Validating activation security token...</p>
          </div>
        )}

        {/* Load Error State */}
        {!isLoadingDetails && loadError && (
          <div className="p-5 rounded-xl bg-red-500/10 border border-red-500/30 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-red-500/15 text-red-500 text-lg flex items-center justify-center mx-auto">
              ✕
            </div>
            <h3 className="text-sm font-bold text-red-500">Activation Link Invalid</h3>
            <p className="text-xs text-red-500/90 leading-relaxed">{loadError}</p>
            <div className="pt-2">
              <Link
                href="/login"
                className="inline-block px-4 py-2 bg-[var(--wl-surface-alt)] hover:opacity-90 text-[var(--wl-text)] border border-[var(--wl-border)] text-xs font-semibold rounded-lg transition"
              >
                Return to Login
              </Link>
            </div>
          </div>
        )}

        {/* Activation Form */}
        {!isLoadingDetails && !loadError && invitationData && (
          <form onSubmit={handleActivate} className="space-y-5">
            {/* Pre-Approved Account Details Card */}
            <div className="p-4 rounded-xl bg-[var(--wl-input-bg)] border border-[#FF6B00]/40 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--wl-accent-text)] flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#FF6B00] animate-pulse"></span>
                  Approved Credential Profile
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 bg-[#FF6B00]/15 text-[var(--wl-accent-text)] rounded border border-[#FF6B00]/30">
                  VERIFIED
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-[var(--wl-surface)] p-3 rounded-lg border border-[var(--wl-border)]">
                <div>
                  <span className="text-[var(--wl-text-muted)] block text-[10px]">Authorized Role</span>
                  <strong className="text-[var(--wl-text)] text-xs">
                    {roleLabels[invitationData.role] || invitationData.role}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--wl-text-muted)] block text-[10px]">Official Email</span>
                  <strong className="text-[var(--wl-text-secondary)] text-xs font-mono break-all">{invitationData.email}</strong>
                </div>
                {invitationData.metadata?.companyName && (
                  <div className="col-span-2 pt-1">
                    <span className="text-[var(--wl-text-muted)] block text-[10px]">Organization</span>
                    <strong className="text-[var(--wl-text)] text-xs">{invitationData.metadata.companyName}</strong>
                  </div>
                )}
                {invitationData.metadata?.department && (
                  <div className="col-span-2 pt-1">
                    <span className="text-[var(--wl-text-muted)] block text-[10px]">Department</span>
                    <strong className="text-[var(--wl-text)] text-xs">{invitationData.metadata.department}</strong>
                  </div>
                )}
              </div>
            </div>

            {/* Password Creation Inputs */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--wl-text-secondary)] mb-1.5">
                  Set Your Account Password
                </label>
                <input
                  type="password"
                  placeholder="Minimum 6 characters"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full p-3 text-sm rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none transition placeholder:text-[var(--wl-text-subtle)]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--wl-text-secondary)] mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  placeholder="Re-enter your password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full p-3 text-sm rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none transition placeholder:text-[var(--wl-text-subtle)]"
                />
              </div>
            </div>

            {submitError && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-500">
                {submitError}
              </div>
            )}

            {submitSuccess && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs text-emerald-500">
                {submitSuccess}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-[#FF6B00] hover:bg-[#FF6B00]/90 text-white font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md shadow-[#FF6B00]/20 flex items-center justify-center gap-2 text-sm"
            >
              {isSubmitting ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  Activating Account...
                </>
              ) : (
                "Activate Account & Continue"
              )}
            </button>
          </form>
        )}

        <p className="text-[var(--wl-text-muted)] text-xs text-center mt-6">
          Already have an active account?{" "}
          <Link href="/login" className="text-[var(--wl-accent-text)] hover:underline font-semibold">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function ActivatePage() {
  return (
    <Suspense fallback={<div className="bg-[var(--wl-bg)] min-h-screen flex items-center justify-center text-[var(--wl-text)] text-xs">Loading...</div>}>
      <ActivationForm />
    </Suspense>
  );
}
