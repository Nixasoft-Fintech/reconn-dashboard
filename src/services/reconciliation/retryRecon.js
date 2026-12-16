
import { apiBaseUrl, requestJson } from "./client.js";

// ============================================================
// RETRY RECONCILIATION
// ============================================================

export async function retryReconciliation(jobId, { signal } = {}) {
  if (!jobId) {
    throw new Error("A job ID is required to retry reconciliation.");
  }

  return requestJson(
    "Retry reconciliation",
    `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/retry`,
    {
      method: "POST",
      signal,
    },
  );
}
