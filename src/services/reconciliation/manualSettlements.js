import { apiBaseUrl, requestJson } from "./client.js";

// ============================================================
// MANUAL SETTLEMENTS
// ============================================================

/**
 * Create a manual settlement between a source record and a bank row.
 * POST /api/reconciliation/{job_id}/manual-settlements
 */

export async function createManualSettlement(jobId, payload, { signal } = {}) {
  if (!jobId) {
    throw new Error("A job ID is required.");
  }

  const url = `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/manual-settlements`;

  return requestJson("Create manual settlement", url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
    signal,
  });
}

/**
 * List manual settlements for a job.
 * GET /api/reconciliation/{job_id}/manual-settlements
 */

export async function getManualSettlements(
  jobId,
  { page = 1, limit = 100, status = "all", signal } = {},
) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    status: String(status),
  });

  const url = `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/manual-settlements?${params}`;

  return requestJson("Get manual settlements", url, { signal });
}

/**
 * Reverse an active manual settlement.
 * POST /api/reconciliation/manual-settlements/{settlement_id}/reverse
 */

export async function reverseManualSettlement(
  settlementId,
  { reason, signal } = {},
) {
  if (!settlementId) {
    throw new Error("A settlement ID is required.");
  }

  const url = `${apiBaseUrl}/api/reconciliation/manual-settlements/${encodeURIComponent(settlementId)}/reverse`;

  return requestJson("Reverse manual settlement", url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(reason ? { reason } : {}),
    signal,
  });
}
