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
  if (!jobId) {
    throw new Error("Job ID is required.");
  }

  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    status: String(status),
  });

  const url = `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/manual-settlements?${params}`;

  return requestJson("Get manual settlements", url, { signal });
}

export async function reverseManualSettlement(
  settlementId,
  { reason, signal } = {},
) {
  if (!settlementId) {
    throw new Error("Settlement ID is required.");
  }

  const url = `${apiBaseUrl}/api/reconciliation/manual-settlements/${encodeURIComponent(settlementId)}/reverse`;

  const options = {
    method: "POST",
    headers: {
      Accept: "application/json",
    },
    signal,
  };

  if (reason) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify({ reason });
  }

  return requestJson("Reverse manual settlement", url, options);
}
