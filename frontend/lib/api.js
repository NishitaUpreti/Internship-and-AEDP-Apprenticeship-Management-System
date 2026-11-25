/**
 * Centralized API Client for P15 Internship & AEDP Management Platform
 * Handles HTTP requests, JWT token injection, session validation, and error normalization.
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

/**
 * Retrieves the stored JWT authentication token from localStorage
 * @returns {string|null}
 */
export function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

/**
 * Stores the authentication token in localStorage
 * @param {string} token
 */
export function setToken(token) {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem("token", token);
  } else {
    localStorage.removeItem("token");
  }
}

/**
 * Retrieves the stored authenticated user object from localStorage
 * @returns {object|null}
 */
export function getCurrentUser() {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.error("Failed to parse stored user profile:", err);
    return null;
  }
}

/**
 * Stores the authenticated user object in localStorage
 * @param {object} user
 */
export function setCurrentUser(user) {
  if (typeof window === "undefined") return;
  if (user) {
    localStorage.setItem("user", JSON.stringify(user));
  } else {
    localStorage.removeItem("user");
  }
  window.dispatchEvent(new Event("p15_user_changed"));
}

/**
 * Clears all authentication state from localStorage
 */
export function clearAuth() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.dispatchEvent(new Event("p15_user_changed"));
}

/**
 * Checks whether the client currently holds an active token
 * @returns {boolean}
 */
export function isAuthenticated() {
  return Boolean(getToken());
}

/**
 * Resolves standard dashboard path for a given role
 * @param {string} role
 * @returns {string}
 */
export function getRoleDashboardPath(role) {
  switch (role) {
    case "STUDENT":
      return "/student";
    case "EMPLOYER_ADMIN":
      return "/employer";
    case "INDUSTRY_SUPERVISOR":
      return "/supervisor";
    case "FACULTY_SUPERVISOR":
      return "/faculty";
    case "INTERNSHIP_COORDINATOR":
      return "/coordinator";
    case "ADMIN":
    case "HOD":
    case "DEAN":
      return "/admin";
    default:
      return "/";
  }
}

/**
 * Verifies if a given destination pathname is authorized for a user role
 * Prevents cross-role redirects (e.g. STUDENT redirected to /supervisor)
 * @param {string} pathname
 * @param {string} role
 * @returns {boolean}
 */
export function isRouteAllowedForRole(pathname, role) {
  if (!pathname || !role) return false;
  if (role === "ADMIN") return true;

  // Strip query params and hashes for prefix comparison
  const path = pathname.split("?")[0].split("#")[0];

  const rolePrefixes = {
    STUDENT: ["/student"],
    EMPLOYER_ADMIN: ["/employer"],
    INDUSTRY_SUPERVISOR: ["/supervisor"],
    FACULTY_SUPERVISOR: ["/faculty"],
    INTERNSHIP_COORDINATOR: ["/coordinator"],
    HOD: ["/admin"],
    DEAN: ["/admin"],
  };

  const allowedPrefixes = rolePrefixes[role] || [];
  if (allowedPrefixes.some((prefix) => path === prefix || path.startsWith(prefix + "/"))) {
    return true;
  }

  // Non-dashboard routes (e.g. "/" or public content) are permitted
  const allDashboardPrefixes = ["/student", "/employer", "/supervisor", "/faculty", "/coordinator", "/admin"];
  const isDashboardRoute = allDashboardPrefixes.some((prefix) => path === prefix || path.startsWith(prefix + "/"));
  return !isDashboardRoute;
}

/**
 * Generic request handler with JWT authorization and error handling
 * @param {string} endpoint - API endpoint (e.g. '/api/auth/me')
 * @param {object} options - Fetch options (method, headers, body, etc.)
 * @returns {Promise<any>}
 */
export async function apiRequest(endpoint, options = {}) {
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_BASE_URL.replace(/\/$/, "")}/${endpoint.replace(/^\//, "")}`;

  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...options.headers,
  };

  const token = getToken();
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers,
  };

  try {
    const response = await fetch(url, config);

    // Handle HTTP 401 Unauthorized / Token Expired
    if (response.status === 401) {
      if (typeof window !== "undefined") {
        const isAuthRoute =
          window.location.pathname.startsWith("/login") ||
          window.location.pathname.startsWith("/signup");
        if (!isAuthRoute) {
          clearAuth();
          // Optionally trigger event or redirect
          window.location.replace(
            `/login?sessionExpired=true&from=${encodeURIComponent(
              window.location.pathname
            )}`
          );
        }
      }
    }

    const contentType = response.headers.get("content-type");
    let data = null;
    if (contentType && contentType.includes("application/json")) {
      data = await response.json();
    } else {
      const text = await response.text();
      data = { message: text };
    }

    if (!response.ok) {
      const errorMsg =
        data?.message ||
        data?.error ||
        `Request failed with HTTP status ${response.status}`;
      const error = new Error(errorMsg);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  } catch (err) {
    if (err.status) {
      throw err;
    }
    // Network or connection errors
    const networkError = new Error(
      "Unable to communicate with the backend server. Please verify the service is running."
    );
    networkError.status = 0;
    networkError.original = err;
    throw networkError;
  }
}

export const api = {
  get: (endpoint, options = {}) =>
    apiRequest(endpoint, { ...options, method: "GET" }),

  post: (endpoint, body, options = {}) =>
    apiRequest(endpoint, {
      ...options,
      method: "POST",
      body: JSON.stringify(body),
    }),

  put: (endpoint, body, options = {}) =>
    apiRequest(endpoint, {
      ...options,
      method: "PUT",
      body: JSON.stringify(body),
    }),

  patch: (endpoint, body, options = {}) =>
    apiRequest(endpoint, {
      ...options,
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  delete: (endpoint, options = {}) =>
    apiRequest(endpoint, { ...options, method: "DELETE" }),
};

export default api;

export { API_BASE_URL };

/**
 * Converts a File object to a base64 string (data portion only, no prefix).
 * @param {File} file
 * @returns {Promise<string>} base64-encoded file content
 */
export async function uploadResumeFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]); // base64 string
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
