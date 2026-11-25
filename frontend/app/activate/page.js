"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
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
    <div className="bg-[#101D2C] min-h-screen flex items-center justify-center p-4">
      <div className="bg-[#18232F] p-8 rounded-2xl w-full max-w-lg my-8 shadow-2xl border border-[#293746]">
        {/* Platform Branding */}
        <div className="flex flex-col items-center mb-6">
          <Link href="/" className="flex flex-col items-center gap-2 mb-2 group">
            <WorkLedgerIcon size={52} className="group-hover:scale-105 transition-transform" />
            <div className="text-center mt-1">
              <span className="text-white text-2xl font-extrabold tracking-tight">
                Work<span className="text-[#55D6D0]">Ledger</span>
              </span>
              <span className="text-[#16A99C] text-[10px] uppercase font-bold tracking-[0.16em] block mt-0.5">
                Verified Work. Earned Credit.
              </span>
            </div>
          </Link>
          <h1 className="text-white text-xl font-bold text-center mt-3">Activate Your Account</h1>
          <p className="text-[#A8BBCB] text-xs text-center mt-0.5">
            Institutional Access &amp; Credential Setup
          </p>
        </div>

        {/* Loading State */}
        {isLoadingDetails && (
          <div className="py-12 flex flex-col items-center justify-center space-y-3">
            <span className="w-8 h-8 border-2 border-teal-400 border-t-transparent rounded-full animate-spin"></span>
            <p className="text-xs text-gray-300">Validating activation security token...</p>
          </div>
        )}

        {/* Load Error State */}
        {!isLoadingDetails && loadError && (
          <div className="p-5 rounded-xl bg-red-950/60 border border-red-800 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-red-900/50 text-red-300 text-lg flex items-center justify-center mx-auto">
              ✕
            </div>
            <h3 className="text-sm font-bold text-red-200">Activation Link Invalid</h3>
            <p className="text-xs text-red-300 leading-relaxed">{loadError}</p>
            <div className="pt-2">
              <Link
                href="/login"
                className="inline-block px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white text-xs font-semibold rounded-lg transition"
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
            <div className="p-4 rounded-xl bg-[#121c27] border border-teal-500/40 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#55D6D0] flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse"></span>
                  Approved Credential Profile
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 bg-teal-900/40 text-teal-300 rounded border border-teal-700/50">
                  VERIFIED
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-[#0b1219] p-3 rounded-lg border border-teal-900/30">
                <div>
                  <span className="text-gray-400 block text-[10px]">Authorized Role</span>
                  <strong className="text-white text-xs">
                    {roleLabels[invitationData.role] || invitationData.role}
                  </strong>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px]">Official Email</span>
                  <strong className="text-gray-200 text-xs font-mono break-all">{invitationData.email}</strong>
                </div>
                {invitationData.metadata?.companyName && (
                  <div className="col-span-2 pt-1">
                    <span className="text-gray-400 block text-[10px]">Organization</span>
                    <strong className="text-white text-xs">{invitationData.metadata.companyName}</strong>
                  </div>
                )}
                {invitationData.metadata?.department && (
                  <div className="col-span-2 pt-1">
                    <span className="text-gray-400 block text-[10px]">Department</span>
                    <strong className="text-white text-xs">{invitationData.metadata.department}</strong>
                  </div>
                )}
              </div>
            </div>

            {/* Password Creation Inputs */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Set Your Account Password
                </label>
                <input
                  type="password"
                  placeholder="Minimum 6 characters"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full p-3 text-sm rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-teal-500 outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  placeholder="Re-enter your password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full p-3 text-sm rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-teal-500 outline-none transition"
                />
              </div>
            </div>

            {submitError && (
              <div className="p-3 bg-red-950/60 border border-red-800 rounded-lg text-xs text-red-300">
                {submitError}
              </div>
            )}

            {submitSuccess && (
              <div className="p-3 bg-emerald-950/60 border border-emerald-800 rounded-lg text-xs text-emerald-300">
                {submitSuccess}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-gradient-to-r from-teal-600 to-[#16A99C] hover:from-teal-700 hover:to-teal-800 text-white font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md flex items-center justify-center gap-2 text-sm"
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

        <p className="text-gray-400 text-xs text-center mt-6">
          Already have an active account?{" "}
          <Link href="/login" className="text-teal-400 hover:text-teal-300 font-semibold">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function ActivatePage() {
  return (
    <Suspense fallback={<div className="bg-[#101D2C] min-h-screen flex items-center justify-center text-white text-xs">Loading...</div>}>
      <ActivationForm />
    </Suspense>
  );
}
