"use client";

import { useEffect, useRef } from "react";
import { Moon, Sun } from "lucide-react";

function applyTheme(stored) {
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const effective = stored === "light" || stored === "dark" ? stored : systemDark ? "dark" : "light";

  document.documentElement.dataset.theme = effective;
  document.documentElement.style.colorScheme = effective;

  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", stored === "light" || stored === "dark" ? stored : "light dark");
  }
}

/**
 * Toggles light/dark theme across `data-theme`, `<meta name="color-scheme">`, and `localStorage`.
 */
export default function ThemeToggle({ className = "p-2.5 rounded-xl border border-[var(--wl-border)] bg-[var(--wl-surface)] hover:border-[#FF7900] text-[var(--wl-text-secondary)] hover:text-[var(--wl-text)] transition-colors cursor-pointer" }) {
  const transitionTimerRef = useRef(null);

  useEffect(() => {
    const syncTheme = () => {
      let stored = null;
      try {
        stored = localStorage.getItem("color-scheme");
      } catch {}
      applyTheme(stored);
    };

    syncTheme();

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    window.addEventListener("storage", syncTheme);
    mq.addEventListener?.("change", syncTheme);
    return () => {
      window.removeEventListener("storage", syncTheme);
      mq.removeEventListener?.("change", syncTheme);
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, []);

  const toggleColorScheme = () => {
    const root = document.documentElement;
    root.classList.add("wl-theme-transitioning");
    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = setTimeout(() => {
      root.classList.remove("wl-theme-transitioning");
    }, 460);

    const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const systemScheme = systemDark ? "dark" : "light";
    let stored = null;
    try {
      stored = localStorage.getItem("color-scheme");
    } catch {}
    const currentRendered =
      stored === "light" || stored === "dark"
        ? stored
        : root.dataset.theme || systemScheme;
    const target = currentRendered === "dark" ? "light" : "dark";

    if (target !== systemScheme) {
      try {
        localStorage.setItem("color-scheme", target);
      } catch {}
      applyTheme(target);
    } else {
      try {
        localStorage.removeItem("color-scheme");
      } catch {}
      applyTheme(null);
    }
  };

  return (
    <button
      type="button"
      onClick={toggleColorScheme}
      className={className}
      title="Toggle color theme"
    >
      <span className="theme-dark-only">
        <Sun size={18} aria-hidden="true" />
        <span className="sr-only">Switch to light theme</span>
      </span>
      <span className="theme-light-only">
        <Moon size={18} aria-hidden="true" />
        <span className="sr-only">Switch to dark theme</span>
      </span>
    </button>
  );
}
