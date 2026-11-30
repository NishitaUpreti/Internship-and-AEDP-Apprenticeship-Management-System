"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { WorkLedgerIcon } from "../components/WorkLedgerLogo";
import {
  api,
  setToken,
  setCurrentUser,
  getCurrentUser,
  isAuthenticated,
  getRoleDashboardPath,
  isRouteAllowedForRole,
} from "../../lib/api";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);

  // Derived notice from query params
  const isSessionExpired = searchParams.get("sessionExpired") === "true";

  // Check for existing valid session and redirect
  useEffect(() => {
    if (isAuthenticated()) {
      const activeUser = getCurrentUser();
      if (activeUser && activeUser.role) {
        const from = searchParams.get("from");
        const target =
          from && isRouteAllowedForRole(from, activeUser.role)
            ? from
            : getRoleDashboardPath(activeUser.role);
        const timer = setTimeout(() => {
          router.push(target);
        }, 500);
        return () => clearTimeout(timer);
      }
    }
  }, [router, searchParams]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Please enter your registered email address.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please provide a valid email format (e.g. user@example.com).");
      return;
    }
    if (!password) {
      setError("Please enter your account password.");
      return;
    }

    setIsLoading(true);

    try {
      const data = await api.post("/api/auth/login", {
        email: trimmedEmail,
        password,
      });

      if (!data || !data.token) {
        throw new Error("No authorization token returned by authentication service.");
      }

      setSuccess(`Authentication successful! Welcome back, ${data.user?.name || "User"}.`);

      // Store in localStorage via centralized api utility
      setToken(data.token);
      setCurrentUser(data.user);

      // Determine target destination ensuring role authorization
      const fromParam = searchParams.get("from");
      const targetRoute =
        fromParam && isRouteAllowedForRole(fromParam, data.user?.role)
          ? fromParam
          : getRoleDashboardPath(data.user?.role);

      setTimeout(() => {
        router.push(targetRoute);
      }, 700);
    } catch (err) {
      console.error("Login failure:", err);
      setError(
        err.message || "Authentication failed. Please check your credentials and try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F5] flex items-center justify-center p-4 sm:p-6 lg:p-12">
      {/* Container with Split-Layout */}
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-[#303030] bg-[#111111] shadow-2xl">
        
        {/* Left Side: Brand Identity & Institutional Editorial Presentation */}
        <div className="lg:col-span-6 p-8 sm:p-12 bg-gradient-to-br from-[#121212] via-[#0E0E0E] to-[#0A0A0A] border-b lg:border-b-0 lg:border-r border-[#303030] flex flex-col justify-between relative overflow-hidden">
          {/* Subtle Accent Glow & Top Orange Line */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#FF7900] via-[#FF8C24] to-transparent"></div>
          <div className="absolute -top-24 -left-24 w-72 h-72 bg-[#FF7900]/10 rounded-full blur-3xl pointer-events-none"></div>

          <div>
            {/* Logo & Header */}
            <Link href="/" className="inline-flex items-center gap-3 group mb-8">
              <WorkLedgerIcon size={44} className="group-hover:scale-105 transition-transform" />
              <div>
                <span className="text-xl font-extrabold tracking-tight text-white block">
                  Work<span className="text-[#FF7900]">Ledger</span>
                </span>
                <span className="text-[10px] uppercase font-bold tracking-[0.18em] text-[#FF8C24] block mt-0.5">
                  Verified Work. Earned Credit.
                </span>
              </div>
            </Link>

            {/* Editorial Title */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FF7900]/10 border border-[#FF7900]/30 text-[#FF8C24] text-[11px] font-bold uppercase tracking-wider mb-5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF7900] animate-pulse"></span>
              Enterprise Gateway
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#F5F5F5] leading-tight mb-4">
              Institutional Apprenticeship &amp; Credit Governance.
            </h1>

            <p className="text-sm text-[#A1A1A1] leading-relaxed mb-8">
              Unified workspace for accredited students, industry supervisors, academic coordinators, and university leadership to verify workplace learning under NEP 2020 frameworks.
            </p>

            {/* Feature Highlights */}
            <div className="space-y-3.5 mb-8">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-[#171717] border border-[#262626]">
                <div className="w-7 h-7 rounded-lg bg-[#FF7900]/15 text-[#FF7900] border border-[#FF7900]/30 flex items-center justify-center shrink-0 text-xs font-bold">
                  01
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#F5F5F5]">NEP 2020 Credit Pipeline</h4>
                  <p className="text-[11px] text-[#A1A1A1] mt-0.5">Automated 40-hour to 1-credit calculation with multi-tier audit trails.</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-[#171717] border border-[#262626]">
                <div className="w-7 h-7 rounded-lg bg-[#FF7900]/15 text-[#FF7900] border border-[#FF7900]/30 flex items-center justify-center shrink-0 text-xs font-bold">
                  02
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#F5F5F5]">Tripartite Agreement Engine</h4>
                  <p className="text-[11px] text-[#A1A1A1] mt-0.5">Cryptographically signed digital execution between student, employer &amp; faculty.</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-[#171717] border border-[#262626]">
                <div className="w-7 h-7 rounded-lg bg-[#FF7900]/15 text-[#FF7900] border border-[#FF7900]/30 flex items-center justify-center shrink-0 text-xs font-bold">
                  03
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#F5F5F5]">Tamper-Evident Hour Logs</h4>
                  <p className="text-[11px] text-[#A1A1A1] mt-0.5">Dual-supervisor verification prevents credit inflation and ensures compliance.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Minimal Technical Metadata */}
          <div className="pt-6 border-t border-[#242424] flex items-center justify-between text-[10px] font-mono text-[#707070]">
            <span>GATEWAY // SECURE SESSION</span>
            <span>TLS 1.3 // 256-BIT JWT</span>
          </div>
        </div>

        {/* Right Side: Elevated Dark Authentication Form */}
        <div className="lg:col-span-6 p-8 sm:p-12 bg-[#171717] flex flex-col justify-between">
          <div>
            <div className="mb-6">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF7900] block mb-1">
                Portal Authentication
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-[#F5F5F5]">
                Sign In to WorkLedger
              </h2>
              <p className="text-xs text-[#A1A1A1] mt-1">
                Enter your institutional or corporate credentials to access your workspace.
              </p>
            </div>

            {/* Notices & Alerts */}
            {isSessionExpired && (
              <div className="mb-5 p-3.5 rounded-xl bg-amber-950/40 border border-amber-700/60 text-amber-200 text-xs flex items-center gap-2">
                <svg className="w-4 h-4 shrink-0 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <span>Your session has expired. Please sign in again to continue.</span>
              </div>
            )}
            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-950/40 border border-red-700/60 text-red-200 text-xs flex items-center gap-2">
                <svg className="w-4 h-4 shrink-0 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div className="mb-5 p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-700/60 text-emerald-200 text-xs flex items-center gap-2">
                <svg className="w-4 h-4 shrink-0 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                <span>{success}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-2">
                  Institutional Email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#707070]">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                    </svg>
                  </div>
                  <input
                    type="email"
                    name="email"
                    placeholder="student@university.edu or user@company.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#111111] text-[#F5F5F5] border border-[#303030] text-sm focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] transition placeholder-[#707070]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotModalOpen(true)}
                    className="text-xs text-[#FF7900] hover:text-[#FF8C24] font-medium transition"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#707070]">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder="••••••••"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-12 py-3 rounded-xl bg-[#111111] text-[#F5F5F5] border border-[#303030] text-sm focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] transition placeholder-[#707070]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#707070] hover:text-[#F5F5F5] transition"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 mt-2 bg-[#FF7900] hover:bg-[#FF8C24] text-white rounded-xl font-semibold text-sm transition-all shadow-lg shadow-[#FF7900]/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Authenticating...</span>
                  </>
                ) : (
                  <span>Sign In to Platform &rarr;</span>
                )}
              </button>
            </form>
          </div>

          {/* Bottom Card Footer */}
          <div className="mt-8 pt-6 border-t border-[#242424] text-center">
            <p className="text-[#A1A1A1] text-xs">
              First time on WorkLedger?{" "}
              <Link
                href="/signup"
                className="text-[#FF7900] hover:text-[#FF8C24] font-semibold transition"
              >
                Create an account
              </Link>
            </p>
          </div>

          {/* Institutional Password Reset Notice Modal */}
          {forgotModalOpen && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
              <div className="bg-[#171717] border border-[#303030] max-w-sm w-full rounded-2xl p-6 shadow-2xl relative">
                <div className="w-10 h-10 rounded-full bg-[#FF7900]/15 text-[#FF7900] border border-[#FF7900]/30 flex items-center justify-center mb-3">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-base font-bold text-[#F5F5F5] mb-2">Password Recovery Notice</h3>
                <p className="text-xs text-[#A1A1A1] leading-relaxed mb-4">
                  Self-service password recovery is governed by institutional policy.
                  Please contact your designated <strong>Internship Coordinator</strong> or <strong>System Administrator</strong> to verify your identity.
                </p>
                <div className="bg-[#111111] p-3 rounded-lg border border-[#303030] text-[11px] text-[#A1A1A1] font-mono mb-5 flex items-center justify-between">
                  <span>Contact:</span>
                  <span className="text-[#FF7900]">support@workledger.edu</span>
                </div>
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(false)}
                  className="w-full py-2.5 bg-[#202020] hover:bg-[#282828] border border-[#383838] text-[#F5F5F5] rounded-xl text-xs font-semibold transition"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default function Login() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center p-4">
          <div className="p-8 rounded-2xl bg-[#171717] border border-[#303030] text-center text-xs text-[#A1A1A1] animate-pulse">
            Loading authentication gateway...
          </div>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
