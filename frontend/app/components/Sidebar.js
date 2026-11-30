"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCurrentUser } from "../../lib/useCurrentUser";
import { WorkLedgerIcon } from "./WorkLedgerLogo";

// ─── Hash tracking via useSyncExternalStore ───────────────────────────────────
// Server snapshot = "" (no hash), client reads window.location.hash.
//
// WHY "p15_nav" custom event exists:
//   Next.js <Link> uses history.pushState() internally for same-page hash
//   navigation. pushState does NOT fire the native "hashchange" event (only
//   direct location.hash assignment or manual URL bar changes do).
//   "popstate" only fires on browser back/forward, not on forward pushState.
//
//   Solution: each sidebar Link's onClick dispatches "p15_nav" via a
//   Promise microtask (so pushState has already updated window.location.hash
//   before we re-read it). This gives instant single-click active updates.

function subscribeHash(cb) {
  window.addEventListener("hashchange", cb);
  window.addEventListener("popstate", cb);
  window.addEventListener("p15_nav", cb);   // fired by sidebar Link onClick
  return () => {
    window.removeEventListener("hashchange", cb);
    window.removeEventListener("popstate", cb);
    window.removeEventListener("p15_nav", cb);
  };
}
function getHashSnapshot() {
  return window.location.hash; // e.g. "" | "#applications"
}
function getHashServerSnapshot() {
  return ""; // server always starts with no hash
}

// Comprehensive navigation links configured for all 8 platform roles
export const ROLE_NAVIGATION = {
  STUDENT: [
    { label: "Dashboard",       href: "/student",               icon: "dashboard" },
    { label: "Opportunities",   href: "/student#opportunities",  icon: "briefcase" },
    { label: "My Applications", href: "/student#applications",   icon: "clipboard" },
    { label: "Log Work Hours",  href: "/student#hours",          icon: "clock"     },
    { label: "Academic Credits",href: "/student#credits",        icon: "academic"  },
    { label: "My Certificates", href: "/student#certificates",   icon: "badge"     },
  ],
  EMPLOYER_ADMIN: [
    { label: "Dashboard",       href: "/employer",               icon: "dashboard" },
    { label: "Post Opportunity",href: "/employer#post",          icon: "plus"      },
    { label: "Manage Postings", href: "/employer#opportunities", icon: "briefcase" },
    { label: "Review Applicants",href: "/employer#applicants",   icon: "users"     },
    { label: "Active Interns",  href: "/employer#interns",       icon: "badge"     },
  ],
  INDUSTRY_SUPERVISOR: [
    { label: "Dashboard",          href: "/supervisor",              icon: "dashboard" },
    { label: "Assigned Students",  href: "/supervisor#students",     icon: "users"     },
    { label: "Verify Hours",       href: "/supervisor#hours",        icon: "clock"     },
    { label: "Student Evaluations",href: "/supervisor#evaluations",  icon: "clipboard" },
  ],
  FACULTY_SUPERVISOR: [
    { label: "Dashboard",           href: "/faculty",                icon: "dashboard" },
    { label: "Supervised Students", href: "/faculty#students",       icon: "users"     },
    { label: "Tripartite Agreements",href: "/faculty#agreements",    icon: "document"  },
    { label: "Credit Approvals",    href: "/faculty#credits",        icon: "academic"  },
    { label: "Final Evaluations",   href: "/faculty#evaluations",    icon: "clipboard" },
  ],
  INTERNSHIP_COORDINATOR: [
    { label: "Dashboard",          href: "/coordinator",             icon: "dashboard" },
    { label: "Placements Overview",href: "/coordinator#placements",  icon: "chart"     },
    { label: "Assign Supervisors", href: "/coordinator#supervisors", icon: "users"     },
    { label: "Agreements & MOUs",  href: "/coordinator#agreements",  icon: "document"  },
    { label: "Certificates",       href: "/coordinator#certificates",icon: "badge"     },
    { label: "Department Reports", href: "/coordinator#reports",     icon: "clipboard" },
  ],
  HOD: [
    { label: "Department Dashboard",  href: "/admin",             icon: "dashboard" },
    { label: "Department Placements", href: "/admin#placements",  icon: "chart"     },
    { label: "Credit Endorsements",   href: "/admin#credits",     icon: "academic"  },
    { label: "Faculty Workload",      href: "/admin#faculty",     icon: "users"     },
    { label: "NEP Compliance",        href: "/admin#compliance",  icon: "shield"    },
  ],
  DEAN: [
    { label: "Executive Dashboard",   href: "/admin",             icon: "dashboard" },
    { label: "Institutional Analytics",href: "/admin#analytics",  icon: "chart"     },
    { label: "Accreditation Export",  href: "/admin#reports",     icon: "document"  },
    { label: "Academic Office",       href: "/admin#compliance",  icon: "shield"    },
  ],
  ADMIN: [
    { label: "System Dashboard",    href: "/admin",             icon: "dashboard" },
    { label: "User Directory",      href: "/admin#users",       icon: "users"     },
    { label: "Placements & Credits",href: "/admin#placements",  icon: "academic"  },
    { label: "Certificates",        href: "/admin#certificates",icon: "badge"     },
    { label: "System Audit Logs",   href: "/admin#audits",      icon: "shield"    },
    { label: "Platform Settings",   href: "/admin#settings",    icon: "cog"       },
  ],
};

function renderNavIcon(name, active) {
  const cls = active
    ? "text-[#FF7900]"
    : "text-[#A1A1A1] group-hover:text-[#F5F5F5]";
  const base = `w-5 h-5 ${cls} transition-colors duration-200 shrink-0`;

  switch (name) {
    case "dashboard":
      return (
        <svg className={base} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      );
    case "briefcase":
      return (
        <svg className={base} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      );
    case "clipboard":
      return (
        <svg className={base} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
        </svg>
      );
    case "clock":
      return (
        <svg className={base} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    case "academic":
      return (
        <svg className={base} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path d="M12 14l9-5-9-5-9 5 9 5z" />
          <path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" />
        </svg>
      );
    case "users":
      return (
        <svg className={base} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      );
    case "document":
      return (
        <svg className={base} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
      );
    case "chart":
      return (
        <svg className={base} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      );
    case "shield":
      return (
        <svg className={base} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
      );
    case "plus":
      return (
        <svg className={base} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
        </svg>
      );
    case "badge":
      return (
        <svg className={base} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
        </svg>
      );
    case "cog":
      return (
        <svg className={base} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      );
    default:
      return (
        <svg className={base} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      );
  }
}

/**
 * Determines whether a nav item should be highlighted as active.
 *
 * Rules (evaluated in priority order):
 *  1. Items with a hash (e.g. /student#applications):
 *     Active when both the pathname matches AND the current hash matches.
 *  2. Dashboard items (no hash, e.g. /student):
 *     Active ONLY when the pathname matches AND there is no hash
 *     (i.e. the user is on the bare route, not a hash section).
 *
 * This prevents Dashboard from staying active while a hash section is selected.
 */
function computeIsActive(item, pathname, hash) {
  const [itemPath, itemHash] = item.href.split("#");
  const normalizedHash = itemHash ? `#${itemHash}` : "";

  if (normalizedHash) {
    // Hash item: both path and hash must match
    return pathname === itemPath && hash === normalizedHash;
  }
  // No-hash (dashboard) item: path matches AND no hash is active (or #dashboard)
  return pathname === itemPath && (hash === "" || hash === "#dashboard");
}

export default function Sidebar({
  role: propRole,
  isCollapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
}) {
  const pathname = usePathname();
  const currentUser = useCurrentUser();

  // Track hash client-side via useSyncExternalStore (hydration-safe, no setState-in-effect)
  const hash = useSyncExternalStore(subscribeHash, getHashSnapshot, getHashServerSnapshot);

  const effectiveRole = propRole || currentUser?.role || "STUDENT";
  const navLinks = ROLE_NAVIGATION[effectiveRole] || ROLE_NAVIGATION.STUDENT;

  const roleLabels = {
    STUDENT: "Student Portal",
    EMPLOYER_ADMIN: "Employer Admin",
    INDUSTRY_SUPERVISOR: "Industry Supervisor",
    FACULTY_SUPERVISOR: "Faculty Supervisor",
    INTERNSHIP_COORDINATOR: "Coordinator Portal",
    HOD: "Head of Dept",
    DEAN: "Dean / Academic Office",
    ADMIN: "System Admin",
  };

  const navContent = (
    <div className="flex flex-col h-full justify-between">
      {/* Header / Brand */}
      <div>
        <div className={`p-4 border-b border-[#303030] flex items-center ${isCollapsed ? "justify-center" : "justify-between"}`}>
          {!isCollapsed ? (
            <div className="flex items-center gap-2.5">
              <WorkLedgerIcon size={30} />
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-[#FF7900] block leading-tight">
                  {roleLabels[effectiveRole] || "WorkLedger"}
                </span>
                <h2 className="text-sm font-extrabold text-[#F5F5F5] truncate tracking-tight">
                  Work<span className="text-[#FF7900]">Ledger</span>
                </h2>
              </div>
            </div>
          ) : (
            <div className="py-0.5" title="WorkLedger">
              <WorkLedgerIcon size={26} />
            </div>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="p-1.5 rounded-lg text-[#A1A1A1] hover:text-[#F5F5F5] hover:bg-[#1a1a1a] focus:outline-none transition"
              title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <svg
                className={`w-4 h-4 transition-transform duration-200 ${isCollapsed ? "rotate-180" : ""}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              </svg>
            </button>
          )}
        </div>

        {/* Navigation list */}
        <nav className="p-3 space-y-0.5" aria-label="Sidebar navigation">
          {navLinks.map((item) => {
            const isActive = computeIsActive(item, pathname, hash);

            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={(e) => {
                  // Close mobile drawer if open
                  onCloseMobile?.();

                  const [itemPath, itemHash] = item.href.split("#");
                  const targetHash = itemHash ? `#${itemHash}` : "";

                  // If on the same page, execute synchronous hash update immediately
                  if (pathname === itemPath) {
                    e.preventDefault();
                    if (window.location.hash !== targetHash) {
                      window.history.pushState(null, "", item.href);
                    }
                    window.dispatchEvent(new Event("p15_nav"));
                    window.dispatchEvent(new Event("hashchange"));
                  } else {
                    // Cross-page navigation: let Next.js handle, and dispatch after navigation
                    Promise.resolve().then(() => {
                      window.dispatchEvent(new Event("p15_nav"));
                    });
                  }
                }}
                className={[
                  "group relative flex items-center gap-3 px-3 py-2.5 rounded-xl",
                  "text-xs font-medium transition-all duration-200 cursor-pointer select-none",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7900]/50",
                  isActive
                    ? "bg-[#FF7900]/15 text-[#FF7900] font-semibold border border-[#FF7900]/30 shadow-sm"
                    : "text-[#A1A1A1] hover:text-[#F5F5F5] hover:bg-[#1a1a1a] hover:border-l-2 hover:border-[#FF7900]/40",
                  isCollapsed ? "justify-center" : "",
                ].join(" ")}
                title={isCollapsed ? item.label : undefined}
              >
                {/* Left accent bar — expanded sidebar only */}
                {isActive && !isCollapsed && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-6 rounded-r-full bg-[#FF7900] shadow-sm shadow-[#FF7900]/60" />
                )}

                {renderNavIcon(item.icon, isActive)}

                {!isCollapsed && (
                  <span className="truncate">{item.label}</span>
                )}

                {/* Dot indicator for collapsed sidebar */}
                {isActive && isCollapsed && (
                  <span className="absolute -right-1 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#FF7900] shadow-sm shadow-[#FF7900]/60" />
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer / User Scope badge */}
      <div className={`p-4 border-t border-[#303030] ${isCollapsed ? "text-center" : ""}`}>
        {!isCollapsed ? (
          <div className="bg-[#171717] p-2.5 rounded-xl border border-[#303030]">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-[#707070] font-semibold uppercase tracking-wider">
                Active Role
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20" />
            </div>
            <p className="text-xs font-bold text-[#F5F5F5] truncate">
              {currentUser?.name || "Active Session"}
            </p>
            <div className="flex items-center justify-between text-[10px] font-mono mt-0.5">
              <span className="text-[#FF7900] truncate">{effectiveRole}</span>
              {currentUser?.uid && (
                <span className="text-[#FF8C24] font-semibold">{currentUser.uid}</span>
              )}
            </div>
          </div>
        ) : (
          <div
            className="w-8 h-8 mx-auto rounded-lg bg-[#FF7900]/15 border border-[#FF7900]/30 flex items-center justify-center text-[#FF7900] text-xs font-bold"
            title={effectiveRole}
          >
            {effectiveRole[0]}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden md:block bg-[#111111] border-r border-[#303030] transition-all duration-300 flex-shrink-0 ${
          isCollapsed ? "w-[4.5rem]" : "w-64"
        }`}
      >
        <div className="sticky top-[3.75rem] h-[calc(100vh-3.75rem)] overflow-y-auto">
          {navContent}
        </div>
      </aside>

      {/* Mobile drawer backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 md:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Mobile drawer */}
      <aside
        className={`fixed top-0 bottom-0 left-0 w-64 bg-[#111111] z-50 border-r border-[#303030] shadow-2xl transition-transform duration-300 md:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-full overflow-y-auto">
          {navContent}
        </div>
      </aside>
    </>
  );
}
