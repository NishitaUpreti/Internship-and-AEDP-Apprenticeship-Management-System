"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import AuthShell from "../components/AuthShell";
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
    <div className="bg-[var(--wl-auth-card)] backdrop-blur-xl p-7 sm:p-8 rounded-2xl w-full max-w-md shadow-2xl border border-[var(--wl-border)]">
      {/* Card Header */}
      <div className="mb-6 pb-4 border-b border-[var(--wl-border)]">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em]">
          <span className="text-[var(--wl-text-muted)]">Portal Authentication</span>
          <span className="text-[#FF7900] font-semibold">01 / 01</span>
        </div>
        <Link href="/" className="mt-2 inline-flex items-center gap-2.5 group">
          <WorkLedgerIcon size={28} className="group-hover:scale-105 transition-transform shrink-0" />
          <h2 className="text-[var(--wl-text)] text-xl font-bold tracking-tight">
            Sign In to WorkLedger
          </h2>
        </Link>
        <p className="text-xs text-[var(--wl-text-muted)] mt-1">
          Enter your institutional credentials to access your workspace.
        </p>
      </div>

      {/* Notices & Alerts */}
      {isSessionExpired && (
        <div className="mb-4 p-3 rounded-xl bg-amber-950/40 border border-amber-700/60 text-amber-200 text-xs flex items-center gap-2">
          <svg className="w-4 h-4 shrink-0 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>Your session has expired. Please sign in again to continue.</span>
        </div>
      )}
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-red-950/40 border border-red-700/60 text-red-200 text-xs flex items-center gap-2">
          <svg className="w-4 h-4 shrink-0 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-950/40 border border-emerald-700/60 text-emerald-200 text-xs flex items-center gap-2">
          <svg className="w-4 h-4 shrink-0 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
          </svg>
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-[var(--wl-text-secondary)] text-[11px] font-bold uppercase tracking-wider mb-2">
            Institutional Email
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--wl-text-muted)]">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
              </svg>
            </div>
            <input
              type="email"
              name="email"
              placeholder="e.g. student@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] text-sm focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] transition placeholder:text-[var(--wl-text-subtle)]"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-[var(--wl-text-secondary)] text-[11px] font-bold uppercase tracking-wider">
              Password
            </label>
            <button
              type="button"
              onClick={() => setForgotModalOpen(true)}
              className="text-xs text-[#FF7900] hover:underline transition cursor-pointer"
            >
              Forgot Password?
            </button>
          </div>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--wl-text-muted)]">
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
              className="w-full pl-10 pr-12 py-3 rounded-xl bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] text-sm focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] transition placeholder:text-[var(--wl-text-subtle)]"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] transition cursor-pointer"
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
          className={`w-full py-3.5 bg-[#FF7900] hover:bg-[#FF8C24] text-white rounded-xl font-semibold text-sm shadow-lg shadow-[#FF7900]/20 transition-all cursor-pointer ${
            isLoading ? "opacity-60 cursor-not-allowed" : ""
          }`}
        >
          {isLoading ? "Signing in..." : "Sign In to Platform →"}
        </button>
      </form>

      <div className="mt-6 pt-6 border-t border-[var(--wl-border)] text-center">
        <p className="text-[var(--wl-text-muted)] text-xs">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="text-[#FF7900] hover:underline font-semibold"
          >
            Register here
          </Link>
        </p>
      </div>

      {/* Honest Password Reset Modal */}
      {forgotModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--wl-modal-bg)] border border-[var(--wl-border)] max-w-sm w-full rounded-2xl p-6 shadow-2xl relative">
            <div className="w-10 h-10 rounded-full bg-[#FF7900]/15 text-[#FF7900] border border-[#FF7900]/30 flex items-center justify-center mb-3">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-[var(--wl-text)] mb-2">Password Recovery Notice</h3>
            <p className="text-xs text-[var(--wl-text-secondary)] leading-relaxed mb-4">
              Self-service password recovery is restricted for academic and institutional integrity.
              Please contact your <strong>Internship Coordinator</strong> or <strong>System Administrator</strong> to verify your institutional identity and reset your credentials.
            </p>
            <div className="bg-[var(--wl-recessed)] p-3 rounded-lg border border-[var(--wl-border)] text-[11px] text-[var(--wl-text-muted)] font-mono mb-5 flex items-center justify-between">
              <span>Support Desk:</span>
              <span className="text-[#FF7900]">support@workledger.edu</span>
            </div>
            <button
              type="button"
              onClick={() => setForgotModalOpen(false)}
              className="w-full py-2.5 bg-[var(--wl-surface-alt)] hover:opacity-90 text-[var(--wl-text)] border border-[var(--wl-border)] rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Login() {
  return (
    <AuthShell
      headerTag="Authentication"
      headerSub="// CREDENTIAL_STANDARD"
      sessionTag="SESSION"
      headline="login."
      bandLabel="VERIFICATION // CREDENTIALS"
      hashLabel="HASH: NCRF-AUTH-V2"
      footerLeft="TLS 1.3 ENCRYPTED • WORKLEDGER PORTAL"
    >
      <Suspense
        fallback={
          <div className="p-8 rounded-2xl bg-[var(--wl-auth-card)] border border-[var(--wl-border)] text-center text-xs text-[var(--wl-text-muted)] animate-pulse w-full max-w-md">
            Loading sign in...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
