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
          <span className="text-[var(--wl-accent-text)] font-semibold">01 / 01</span>
        </div>
        <Link href="/" className="mt-2 inline-flex items-center gap-2.5 group">
          <WorkLedgerIcon size={28} className="group-hover:scale-105 transition-transform shrink-0" />
          <h2 className="text-[var(--wl-text)] text-xl font-bold tracking-tight">
            Sign In to WorkLedger
          </h2>
        </Link>
      </div>

      {/* Notices & Alerts */}
      {isSessionExpired && (
        <div className="mb-4 p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-500 text-xs">
          Your session has expired. Please sign in again to continue.
        </div>
      )}
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-[var(--wl-text-secondary)] text-xs font-semibold uppercase tracking-wider mb-2">
            Email Address
          </label>
          <input
            type="email"
            name="email"
            placeholder="e.g. student@example.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full p-3 rounded-xl bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] text-sm focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition placeholder:text-[var(--wl-text-subtle)]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-[var(--wl-text-secondary)] text-xs font-semibold uppercase tracking-wider">
              Password
            </label>
            <button
              type="button"
              onClick={() => setForgotModalOpen(true)}
              className="text-xs text-[var(--wl-accent-text)] hover:underline transition cursor-pointer"
            >
              Forgot Password?
            </button>
          </div>
          <input
            type="password"
            name="password"
            placeholder="••••••••"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-3 rounded-xl bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] text-sm focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition placeholder:text-[var(--wl-text-subtle)]"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className={`w-full py-3.5 bg-[#FF6B00] hover:bg-[#FF6B00]/90 text-white rounded-xl font-semibold text-sm shadow-lg shadow-[#FF6B00]/20 transition-all cursor-pointer ${
            isLoading ? "opacity-60 cursor-not-allowed" : ""
          }`}
        >
          {isLoading ? "Signing in..." : "Sign In to Platform"}
        </button>
      </form>

      <div className="mt-6 pt-6 border-t border-[var(--wl-border)] text-center">
        <p className="text-[var(--wl-text-muted)] text-xs">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="text-[var(--wl-accent-text)] hover:underline font-semibold"
          >
            Register here
          </Link>
        </p>
      </div>

      {/* Honest Password Reset Modal */}
      {forgotModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-[var(--wl-modal-bg)] border border-[var(--wl-border)] max-w-sm w-full rounded-2xl p-6 shadow-2xl">
            <div className="w-10 h-10 rounded-full bg-[#FF6B00]/10 text-[#FF6B00] border border-[#FF6B00]/30 flex items-center justify-center mb-3">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <h3 className="text-sm font-bold text-[var(--wl-text)] mb-2">Password Recovery Notice</h3>
            <p className="text-xs text-[var(--wl-text-secondary)] leading-relaxed mb-4">
              Self-service password recovery is restricted for academic and institutional integrity.
              Please contact your <strong>Internship Coordinator</strong> or <strong>System Administrator</strong> to verify your institutional identity and reset your credentials.
            </p>
            <div className="bg-[var(--wl-recessed)] p-2.5 rounded-lg border border-[var(--wl-border)] text-[11px] text-[var(--wl-text-muted)] font-mono mb-4">
              Support Desk: support@workledger.edu
            </div>
            <button
              type="button"
              onClick={() => setForgotModalOpen(false)}
              className="w-full py-2 bg-[var(--wl-surface-alt)] hover:opacity-90 text-[var(--wl-text)] border border-[var(--wl-border)] rounded-lg text-xs font-semibold transition cursor-pointer"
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
