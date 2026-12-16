/* eslint-disable no-unused-vars */

export const apiBaseUrl = (import.meta.env.VITE_API_URL ?? "").replace(
  /\/$/,
  "",
);
console.log("API Base URL:", apiBaseUrl);
export const transactionExportPaths = {
  "Fund Request": "fund-requests",
  "VA Transfer": "va-transactions",
  "Account Statement": "bank-transactions",
  Payout: "payouts",
  NXPayout: "nxpayouts",
  "UPI Payout": "upi-payouts",
};

export const MAX_RETRIES = 2;
export const BASE_RETRY_DELAY = 500;

let requestCounter = 0;
let streamCounter = 0;

// ============================================================
// AUTH TOKEN REFRESH INTERCEPTOR
// ============================================================

let refreshPromise = null;
let isLoggedOut = false;

// Disable interceptor immediately on logout.
export function stopAuthInterceptor() {
  isLoggedOut = true;
}

// Enable interceptor after successful login.
export function startAuthInterceptor() {
  isLoggedOut = false;
}

async function refreshAccessToken() {
  // Never call refresh API after logout.
  if (isLoggedOut) {
    return false;
  }

  if (refreshPromise) {
    return refreshPromise;
  }
  console.log("Refreshing access token...");
  refreshPromise = (async () => {
    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
        },
      });

      return response.ok;
    } catch {
      return false;
    }
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

function redirectToLogin() {
  if (isLoggedOut) {
    return;
  }

  if (window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
}

// ============================================================
// COMMON HELPERS
// ============================================================

function getRequestId() {
  requestCounter += 1;
  return `API-${requestCounter}`;
}

function getTimestamp() {
  return new Date().toISOString();
}

function getDuration(startTime) {
  return `${Date.now() - startTime}ms`;
}

function getReadyStateName(readyState) {
  switch (readyState) {
    case EventSource.CONNECTING:
      return "CONNECTING";
    case EventSource.OPEN:
      return "OPEN";
    case EventSource.CLOSED:
      return "CLOSED";
    default:
      return `UNKNOWN (${readyState})`;
  }
}

export function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Request aborted.", "AbortError"));
      return;
    }

    const timeout = setTimeout(() => {
      signal?.removeEventListener("abort", handleAbort);
      resolve();
    }, ms);

    function handleAbort() {
      clearTimeout(timeout);
      reject(new DOMException("Request aborted.", "AbortError"));
    }

    signal?.addEventListener("abort", handleAbort, { once: true });
  });
}

export function getRetryDelay(response, attempt) {
  const retryAfter = response?.headers?.get("Retry-After");

  if (retryAfter) {
    const seconds = Number(retryAfter);

    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 10000);
    }

    const retryDate = Date.parse(retryAfter);

    if (!Number.isNaN(retryDate)) {
      return Math.min(Math.max(retryDate - Date.now(), 0), 10000);
    }
  }

  return BASE_RETRY_DELAY * 2 ** attempt;
}

export function isRetryableStatus(status) {
  return [408, 425, 429, 500, 502, 503, 504].includes(status);
}

export function isNetworkError(error) {
  return error instanceof TypeError || error?.name === "NetworkError";
}

// ============================================================
// API RESPONSE HANDLING
// ============================================================

export async function readResponse(response) {
  if (response.status === 204) {
    return { success: true };
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const detail = data?.detail;

    const message = Array.isArray(detail)
      ? detail.map((item) => item.msg || JSON.stringify(item)).join(", ")
      : typeof detail === "object" && detail !== null
        ? JSON.stringify(detail)
        : detail;

    throw new Error(message || `Request failed (${response.status}).`);
  }

  if (data === null) {
    return { success: true };
  }

  if (typeof data !== "object") {
    throw new Error("The reconciliation API returned an invalid response.");
  }

  return data;
}

// ============================================================
// CENTRALIZED REQUEST WITH RETRY
// ============================================================

export async function requestJson(label, url, options = {}) {
  const method = (options.method || "GET").toUpperCase();

  const canRetry = method === "GET";

  const isAuthEndpoint =
    url.includes("/api/auth/login") || url.includes("/api/auth/refresh");

  let authRetryCount = 0;

  for (let attempt = 0; ; attempt += 1) {
    if (options.signal?.aborted) {
      throw new DOMException("Request aborted.", "AbortError");
    }

    try {
      const response = await fetch(url, {
        ...options,
        credentials: "include",
      });

      // ======================================================
      // ACCESS TOKEN EXPIRED - REFRESH TOKEN AUTOMATICALLY
      // ======================================================

      if (response.status === 401 && !isAuthEndpoint && authRetryCount === 0) {
        authRetryCount += 1;

        const refreshed = await refreshAccessToken();

        if (refreshed) {
          // Retry original request with refreshed cookie.
          continue;
        }

        // Refresh token is also invalid or expired.
        redirectToLogin();

        throw new Error("Your session has expired. Please login again.");
      }

      // ======================================================
      // NORMAL GET REQUEST RETRY
      // ======================================================

      if (
        canRetry &&
        isRetryableStatus(response.status) &&
        attempt < MAX_RETRIES
      ) {
        const delay = getRetryDelay(response, attempt);

        await wait(delay, options.signal);
        continue;
      }

      return await readResponse(response);
    } catch (error) {
      const aborted = options.signal?.aborted || error?.name === "AbortError";

      if (
        !canRetry ||
        aborted ||
        !isNetworkError(error) ||
        attempt >= MAX_RETRIES
      ) {
        throw error;
      }

      const delay = BASE_RETRY_DELAY * 2 ** attempt;

      await wait(delay, options.signal);
    }
  }
}

// ============================================================
// CSV ERROR HANDLING
// ============================================================

export async function getExportErrorMessage(response) {
  const body = await response.text();
  const fallbackMessage = `Request failed (${response.status}).`;

  if (!body) return fallbackMessage;

  try {
    const data = JSON.parse(body);
    const detail = data?.detail;

    const message = Array.isArray(detail)
      ? detail.map((item) => item.msg).join(", ")
      : detail;

    return message || fallbackMessage;
  } catch {
    const message = body.trim();

    return message.startsWith("<") ? fallbackMessage : message;
  }
}

export function getExportFilename(response, fallbackFilename) {
  const contentDisposition = response.headers.get("content-disposition") ?? "";

  const encodedFilename = contentDisposition.match(
    /filename\*=UTF-8''([^;]+)/i,
  )?.[1];

  const plainFilename = contentDisposition.match(/filename="?([^";]+)"?/i)?.[1];

  let filename = plainFilename;

  if (encodedFilename) {
    try {
      filename = decodeURIComponent(encodedFilename);
    } catch {
      filename = plainFilename;
    }
  }

  return filename?.split(/[\\/]/).pop() || fallbackFilename;
}
