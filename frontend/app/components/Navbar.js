"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearAuth, getRoleDashboardPath } from "../../lib/api";
import { useCurrentUser } from "../../lib/useCurrentUser";
import ThemeToggle from "./ThemeToggle";
import WorkLedgerLogo from "./WorkLedgerLogo";

export default function Navbar({ onToggleSidebar, isSidebarCollapsed }) {
  const router = useRouter();
  const user = useCurrentUser();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef(null);
  const notifRef = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    clearAuth();
    setDropdownOpen(false);
    router.push("/login");
  };

  const getRoleBadgeColor = (role) => {
    switch (role) {
      case "STUDENT":
        return "bg-orange-500/15 text-[#FF7900] border-orange-500/30";
      case "EMPLOYER_ADMIN":
        return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
      case "INDUSTRY_SUPERVISOR":
        return "bg-purple-500/15 text-purple-400 border-purple-500/30";
      case "FACULTY_SUPERVISOR":
        return "bg-blue-500/15 text-blue-400 border-blue-500/30";
      case "INTERNSHIP_COORDINATOR":
        return "bg-amber-500/15 text-amber-400 border-amber-500/30";
      case "ADMIN":
      case "DEAN":
      case "HOD":
        return "bg-rose-500/15 text-rose-400 border-rose-500/30";
      default:
        return "bg-[var(--wl-surface-alt)] text-[var(--wl-text-secondary)] border-[var(--wl-border)]";
    }
  };

  const getInitials = (name) => {
    if (!name) return "U";
    const parts = name.trim().split(" ");
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-[var(--wl-header)] backdrop-blur-md border-b border-[var(--wl-border)] shadow-sm">
      <div className="h-full flex items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Hamburger & Brand Logo (mobile / standalone) */}
        <div className="flex items-center gap-3">
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="lg:hidden p-2 rounded-lg text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] hover:bg-[var(--wl-surface-alt)] focus:outline-none focus:ring-2 focus:ring-[#FF7900] transition cursor-pointer"
              aria-label="Toggle navigation menu"
              title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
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
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>
          )}

          {!onToggleSidebar && (
            <WorkLedgerLogo variant="full" size="md" showSubtitle={true} href="/" />
          )}
        </div>

        {/* Center: Search Bar */}
        <div className="flex flex-1 max-w-md mx-2 sm:mx-4">
          <div className="relative w-full">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-[var(--wl-text-muted)]">
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </span>
            <input
              type="text"
              placeholder="Search opportunities, students, records..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 text-xs rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] placeholder:text-[var(--wl-text-subtle)] focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] transition"
            />
          </div>
        </div>

        {/* Right: Theme Toggle, Notifications & User Profile */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <ThemeToggle className="p-2 rounded-lg border border-[var(--wl-border)] bg-[var(--wl-surface)] hover:border-[#FF7900] text-[var(--wl-text-secondary)] hover:text-[var(--wl-text)] transition-colors cursor-pointer" />

          {user ? (
            <>
              {/* Notifications bell */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((prev) => !prev)}
                  className="relative p-2 rounded-lg text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] hover:bg-[var(--wl-surface-alt)] transition cursor-pointer"
                  aria-label="View notifications"
                >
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
                      d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                    />
                  </svg>
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FF7900] ring-2 ring-[var(--wl-bg)]"></span>
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 mt-2 w-72 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] shadow-2xl py-2 z-50 animate-in fade-in zoom-in-95">
                    <div className="px-4 py-2 border-b border-[var(--wl-border)] flex justify-between items-center">
                      <span className="text-xs font-semibold text-[var(--wl-text)]">Notifications</span>
                      <span className="text-[10px] text-[#FF7900] font-medium">1 new</span>
                    </div>
                    <div className="px-4 py-3 text-xs text-[var(--wl-text-secondary)] hover:bg-[var(--wl-surface-alt)] cursor-pointer transition">
                      <p className="font-medium text-[var(--wl-text)]">System Notice</p>
                      <p className="text-[11px] text-[var(--wl-text-muted)] mt-0.5">
                        Connected to WorkLedger Internship and Academic Credit System.
                      </p>
                      <span className="text-[9px] text-[var(--wl-text-subtle)] mt-1 block">Just now</span>
                    </div>
                  </div>
                )}
              </div>

              {/* User Dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-[var(--wl-surface-alt)] transition focus:outline-none cursor-pointer"
                  aria-expanded={dropdownOpen}
                >
                  <div className="w-8 h-8 rounded-full bg-[#FF7900] flex items-center justify-center text-white text-xs font-bold ring-2 ring-[#FF7900]/30">
                    {getInitials(user.name)}
                  </div>
                  <div className="hidden lg:block text-left">
                    <p className="text-xs font-semibold text-[var(--wl-text)] leading-tight">
                      {user.name || "Authenticated User"}
                    </p>
                    <span
                      className={`inline-block text-[9px] uppercase px-1.5 py-0.2 rounded border font-mono tracking-wider ${getRoleBadgeColor(
                        user.role
                      )}`}
                    >
                      {user.role}
                    </span>
                  </div>
                  <svg
                    className={`w-3.5 h-3.5 text-[var(--wl-text-muted)] transition-transform ${
                      dropdownOpen ? "rotate-180" : ""
                    }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] shadow-2xl py-2 z-50">
                    <div className="px-4 py-2 border-b border-[var(--wl-border)]">
                      <p className="text-xs font-semibold text-[var(--wl-text)] truncate">
                        {user.name}
                      </p>
                      <p className="text-[11px] text-[var(--wl-text-muted)] truncate">
                        {user.email}
                      </p>
                      <span
                        className={`inline-block mt-1.5 text-[9px] uppercase px-1.5 py-0.5 rounded border font-mono ${getRoleBadgeColor(
                          user.role
                        )}`}
                      >
                        {user.role}
                      </span>
                    </div>

                    <div className="py-1">
                      <Link
                        href={getRoleDashboardPath(user.role)}
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-xs text-[var(--wl-text-secondary)] hover:text-[var(--wl-text)] hover:bg-[#FF7900]/15 transition"
                      >
                        <svg
                          className="w-4 h-4 text-[#FF7900]"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                          />
                        </svg>
                        Role Dashboard
                      </Link>

                      <Link
                        href="/"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-xs text-[var(--wl-text-secondary)] hover:text-[var(--wl-text)] hover:bg-[var(--wl-surface-alt)] transition"
                      >
                        <svg
                          className="w-4 h-4 text-[var(--wl-text-muted)]"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"
                          />
                        </svg>
                        Platform Home
                      </Link>
                    </div>

                    <div className="border-t border-[var(--wl-border)] pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-4 py-2 text-xs text-red-400 hover:bg-red-950/30 hover:text-red-300 transition text-left cursor-pointer"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                          />
                        </svg>
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3.5 py-1.5 text-xs text-[var(--wl-text-secondary)] hover:text-[var(--wl-text)] hover:bg-[var(--wl-surface-alt)] rounded-lg transition"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className="px-3.5 py-1.5 text-xs bg-[#FF7900] hover:bg-[#FF8C24] text-white font-semibold rounded-lg shadow transition"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
