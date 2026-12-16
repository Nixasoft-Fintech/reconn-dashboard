
import { apiBaseUrl, requestJson } from "./client.js";

// ============================================================
// RECONCILIATION HISTORY
// ============================================================

export async function getReconciliationHistory({
  page = 1,
  limit = 100,
  signal,
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  const url = `${apiBaseUrl}/api/reconciliation/history?${params}`;

  return requestJson("Get reconciliation history", url, { signal });
}

export async function getReconciliationHistoryDetails(
  jobId,
  { signal } = {},
) {
  if (!jobId) {
    throw new Error("A job ID is required.");
  }

  const url = `${apiBaseUrl}/api/reconciliation/history/${encodeURIComponent(jobId)}`;

  return requestJson("Get reconciliation history details", url, { signal });
}
