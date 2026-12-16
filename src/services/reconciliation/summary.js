import { apiBaseUrl, requestJson } from "./client.js";

// ============================================================
// RECONCILIATION SUMMARY
// ============================================================

export async function getReconciliationSummary({ signal } = {}) {
  return requestJson(
    "Get reconciliation summary",
    `${apiBaseUrl}/api/reconciliation/latest/summary`,
    { signal },
  );
}