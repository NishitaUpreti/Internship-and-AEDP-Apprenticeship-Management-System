"use client";

import { useSyncExternalStore } from "react";

function subscribe(callback) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  // Also custom event when user profile is updated in same tab
  window.addEventListener("p15_user_changed", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("p15_user_changed", callback);
  };
}

function getSnapshot() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("user");
}

function getServerSnapshot() {
  return null;
}

/**
 * React 19 / Next.js hook to reactively read the authenticated user from localStorage
 * Uses useSyncExternalStore to eliminate cascading setState-in-effect warnings.
 */
export function useCurrentUser() {
  const rawUser = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  try {
    return rawUser ? JSON.parse(rawUser) : null;
  } catch {
    return null;
  }
}

export default useCurrentUser;
