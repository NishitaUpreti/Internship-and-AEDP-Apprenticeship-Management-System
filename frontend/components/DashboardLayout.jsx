"use client";

import { useSyncExternalStore, useEffect, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import Navbar from "../app/components/Navbar";
import Sidebar from "../app/components/Sidebar";
import { getCurrentUser, isAuthenticated, getRoleDashboardPath } from "../lib/api";

// ─── Sidebar collapsed preference ─────────────────────────────────────────────
// useSyncExternalStore: server=false, client=localStorage value.
// Both server and client first-render agree on `false`, eliminating the mismatch
// on sidebar width / Navbar isSidebarCollapsed prop.

function subscribeSidebarPref(cb) {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
}
function getSidebarSnapshot() {
  return localStorage.getItem("p15_sidebar_collapsed") === "true";
}
function getSidebarServerSnapshot() {
  return false;
}

// ─── Auth state ────────────────────────────────────────────────────────────────
// useSyncExternalStore: server snapshot returns `null` → treated as "loading",
// so server and client first-render both show the loading screen (same HTML).
// After hydration the client snapshot reads localStorage synchronously.

function subscribeAuth(cb) {
  window.addEventListener("storage", cb);
  window.addEventListener("p15_user_changed", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("p15_user_changed", cb);
  };
}
function getAuthServerSnapshot() {
  return null; // null → loading on server
}

function computeAuthJson(requiredRole, allowedRoles) {
  if (!isAuthenticated()) {
    return JSON.stringify({ loading: false, authorized: false, user: null, message: "Unauthenticated" });
  }
  const user = getCurrentUser();
  if (!user || !user.role) {
    return JSON.stringify({ loading: false, authorized: false, user: null, message: "Invalid session" });
  }

  const acceptableRoles = [];
  if (requiredRole) {
    if (Array.isArray(requiredRole)) acceptableRoles.push(...requiredRole);
    else acceptableRoles.push(requiredRole);
  }
  if (allowedRoles && allowedRoles.length > 0) acceptableRoles.push(...allowedRoles);

  const hasAccess =
    acceptableRoles.length === 0 ||
    acceptableRoles.includes(user.role) ||
    user.role === "ADMIN";

  return JSON.stringify({
    loading: false,
    authorized: hasAccess,
    user,
    message: hasAccess
      ? ""
      : `Access Denied: Your account role (${user.role}) is not authorized to access this workspace (${acceptableRoles.join(", ")}).`,
  });
}

export default function DashboardLayout({
  children,
  requiredRole,
  allowedRoles = [],
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  // ── Hydration-safe sidebar state ─────────────────────────────────────────
  const isCollapsed = useSyncExternalStore(
    subscribeSidebarPref,
    getSidebarSnapshot,
    getSidebarServerSnapshot
  );

  // ── Hydration-safe auth state ─────────────────────────────────────────────
  // getSnapshot must be stable — wrap in useCallback so the closure captures
  // requiredRole / allowedRoles without mutating a ref during render.
  const getAuthSnapshot = useCallback(
    () => computeAuthJson(requiredRole, allowedRoles),
    [requiredRole, allowedRoles] // these are always static literals from layout files
  );

  const rawAuthJson = useSyncExternalStore(
    subscribeAuth,
    getAuthSnapshot,
    getAuthServerSnapshot
  );

  const authState = rawAuthJson
    ? JSON.parse(rawAuthJson)
    : { loading: true, authorized: false, user: null, message: "" };

  // ── Toggle sidebar ────────────────────────────────────────────────────────
  const handleToggleCollapse = () => {
    const next = !isCollapsed;
    localStorage.setItem("p15_sidebar_collapsed", String(next));
    // fire a storage event so useSyncExternalStore re-reads the value in-tab
    window.dispatchEvent(new StorageEvent("storage", { key: "p15_sidebar_collapsed" }));
  };

  // ── Redirect unauthenticated users (must be in useEffect, not render) ─────
  useEffect(() => {
    if (!authState.loading && !authState.authorized && authState.message === "Unauthenticated") {
      router.push(`/login?from=${encodeURIComponent(pathname)}`);
    }
  }, [authState.loading, authState.authorized, authState.message, router, pathname]);

  // ── Loading screen (shown on server and during first client render) ───────
  if (authState.loading) {
    return (
      <div className="min-h-screen bg-[var(--wl-bg)] text-[var(--wl-text)] flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 rounded-2xl bg-[#FF7900]/15 border border-[#FF7900]/30 flex items-center justify-center animate-pulse mb-4">
          <span className="text-[#FF7900] font-black text-lg">WL</span>
        </div>
        <p className="text-[11px] uppercase tracking-widest text-[var(--wl-text-muted)] font-semibold">
          Verifying session &amp; role permissions...
        </p>
      </div>
    );
  }

  // ── Access denied screen ──────────────────────────────────────────────────
  if (!authState.authorized) {
    return (
      <div className="min-h-screen bg-[var(--wl-bg)] text-[var(--wl-text)] flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-[var(--wl-surface)] border border-red-500/40 rounded-3xl p-8 text-center shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-red-950/60 text-red-400 border border-red-800/80 mx-auto flex items-center justify-center mb-4">
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-[var(--wl-text)] mb-2">Restricted Access</h2>
          <p className="text-xs text-[var(--wl-text-secondary)] mb-6 leading-relaxed">
            {authState.message || "You are not authorized to view this page."}
          </p>
          <div className="flex gap-3 justify-center">
            <button
              type="button"
              onClick={() => router.push(getRoleDashboardPath(authState.user?.role))}
              className="px-4 py-2.5 bg-[#FF7900] hover:bg-[#FF8C24] text-white rounded-xl text-xs font-semibold transition shadow-md shadow-[#FF7900]/20 cursor-pointer"
            >
              Go to Your Dashboard ({authState.user?.role || "Home"})
            </button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="px-4 py-2.5 bg-[var(--wl-surface-alt)] hover:opacity-90 border border-[var(--wl-border)] text-[var(--wl-text)] rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Authorized dashboard layout ───────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[var(--wl-bg)] text-[var(--wl-text)] flex relative">
      {/* Full-height Sidebar */}
      <Sidebar
        role={authState.user?.role}
        isCollapsed={isCollapsed}
        onToggleCollapse={handleToggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Right Column: Navbar beside Sidebar + Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          onToggleSidebar={() => setMobileOpen((prev) => !prev)}
          isSidebarCollapsed={isCollapsed}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full transition-all duration-300">
          {children}
        </main>
      </div>
    </div>
  );
}
