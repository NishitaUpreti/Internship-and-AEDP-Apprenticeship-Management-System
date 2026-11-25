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
    <div className="bg-[#18232F] p-8 rounded-2xl w-full max-w-md shadow-2xl border border-[#293746]">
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
        <p className="text-[#A8BBCB] text-xs text-center mt-0.5">
          INTERNSHIP &amp; ACADEMIC CREDIT MANAGEMENT
        </p>
      </div>

      {/* Notices & Alerts */}
      {isSessionExpired && (
        <div className="mb-4 p-3 rounded-xl bg-blue-950/60 border border-blue-800/80 text-blue-200 text-xs">
          Your session has expired. Please sign in again to continue.
        </div>
      )}
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-red-950/60 border border-red-800/80 text-red-200 text-xs">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-950/60 border border-emerald-800/80 text-emerald-200 text-xs">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-gray-300 text-xs font-semibold uppercase tracking-wider mb-2">
            Email Address
          </label>
          <input
            type="email"
            name="email"
            placeholder="e.g. student@example.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full p-3 rounded-xl bg-[#14181c] text-white border border-gray-700/80 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition placeholder-gray-500"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-gray-300 text-xs font-semibold uppercase tracking-wider">
              Password
            </label>
            <button
              type="button"
              onClick={() => setForgotModalOpen(true)}
              className="text-xs text-orange-400 hover:text-orange-300 transition"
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
            className="w-full p-3 rounded-xl bg-[#14181c] text-white border border-gray-700/80 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition placeholder-gray-500"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className={`w-full py-3.5 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white rounded-xl font-semibold text-sm shadow-lg shadow-orange-600/20 transition-all ${
            isLoading ? "opacity-60 cursor-not-allowed" : ""
          }`}
        >
          {isLoading ? "Signing in..." : "Sign In to Platform"}
        </button>
      </form>

      <div className="mt-6 pt-6 border-t border-gray-800 text-center">
        <p className="text-gray-400 text-xs">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="text-orange-400 hover:text-orange-300 font-semibold"
          >
            Register here
          </Link>
        </p>
      </div>

      {/* Honest Password Reset Modal */}
      {forgotModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-[#1c2127] border border-gray-700 max-w-sm w-full rounded-2xl p-6 shadow-2xl">
            <div className="w-10 h-10 rounded-full bg-amber-950/60 text-amber-400 border border-amber-800 flex items-center justify-center mb-3">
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
            <h3 className="text-sm font-bold text-white mb-2">Password Recovery Notice</h3>
            <p className="text-xs text-gray-300 leading-relaxed mb-4">
              Self-service password recovery is restricted for academic and institutional integrity.
              Please contact your <strong>Internship Coordinator</strong> or <strong>System Administrator</strong> to verify your institutional identity and reset your credentials.
            </p>
            <div className="bg-[#101D2C] p-2.5 rounded-lg border border-[#293746] text-[11px] text-gray-400 font-mono mb-4">
              Support Desk: support@workledger.edu
            </div>
            <button
              type="button"
              onClick={() => setForgotModalOpen(false)}
              className="w-full py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg text-xs font-semibold transition"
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
    <div className="bg-[#101D2C] min-h-screen flex items-center justify-center p-4">
      <Suspense
        fallback={
          <div className="p-8 rounded-2xl bg-[#18232F] border border-[#293746] text-center text-xs text-gray-400 animate-pulse">
            Loading sign in...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
