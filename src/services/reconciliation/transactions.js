import {
  apiBaseUrl,
  transactionExportPaths,
  MAX_RETRIES,
  BASE_RETRY_DELAY,
  requestJson,
  wait,
  getRetryDelay,
  isRetryableStatus,
  isNetworkError,
  getExportErrorMessage,
  getExportFilename,
} from "./client.js";

// ============================================================
// FUND REQUEST TRANSACTIONS
// ============================================================

export async function getFundRequests(
  jobId,
  {
    status = "NOT_FOUND",
    source_status = "",
    page = 1,
    limit = 100,
    search = "",
    signal,
  } = {},
) {
  const params = new URLSearchParams({
    status,
    page: String(page),
    limit: String(limit),
  });
  if (search) params.set("search", search);

  if (source_status) {
    params.set("source_status", source_status);
  }

  const url = `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/fund-requests?${params}`;

  return requestJson("Get fund request transactions", url, { signal });
}

// ============================================================
// VA TRANSACTIONS
// ============================================================

export async function getVaTransactions(
  jobId,
  { status = "NOT_FOUND", page = 1, limit = 100, search = "", signal } = {},
) {
  const params = new URLSearchParams({
    status,
    page: String(page),
    limit: String(limit),
  });
  if (search) params.set("search", search);

  const url = `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/va-transactions?${params}`;

  return requestJson("Get VA transactions", url, { signal });
}

// ============================================================
// PAYOUT TRANSACTIONS
// ============================================================

export async function getPayouts(
  jobId,
  {
    status = "NOT_FOUND",
    source_status = "",
    page = 1,
    limit = 100,
    search = "",
    signal,
  } = {},
) {
  const params = new URLSearchParams({
    status,
    page: String(page),
    limit: String(limit),
  });

  if (search) params.set("search", search);

  if (source_status) {
    params.set("source_status", source_status);
  }

  const url = `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/payouts?${params}`;

  return requestJson("Get payout transactions", url, { signal });
}

// ============================================================
// NXPAYOUT TRANSACTIONS
// ============================================================

export async function getNxpayouts(
  jobId,
  {
    status = "NOT_FOUND",
    source_status = "",
    page = 1,
    limit = 100,
    search = "",
    signal,
  } = {},
) {
  const params = new URLSearchParams({
    status,
    page: String(page),
    limit: String(limit),
  });

  if (search) params.set("search", search);

  if (source_status) {
    params.set("source_status", source_status);
  }

  const url = `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/nxpayouts?${params}`;

  return requestJson("Get NXPayout transactions", url, { signal });
}

// ============================================================
// UPI PAYOUT TRANSACTIONS
// ============================================================

export async function getUpiPayouts(
  jobId,
  {
    status = "NOT_FOUND",
    source_status = "",
    page = 1,
    limit = 100,
    search = "",
    signal,
  } = {},
) {
  const params = new URLSearchParams({
    status,
    page: String(page),
    limit: String(limit),
  });

  if (search) params.set("search", search);

  if (source_status) {
    params.set("source_status", source_status);
  }
  const url = `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/upi-payouts?${params}`;

  return requestJson("Get UPI payout transactions", url, { signal });
}

// ============================================================
// BANK STATEMENT TRANSACTIONS
// ============================================================

export async function getBankTransactions(
  jobId,
  { status = "NOT_FOUND", page = 1, limit = 100, search = "", signal } = {},
) {
  const params = new URLSearchParams({
    status,
    page: String(page),
    limit: String(limit),
  });
  if (search) params.set("search", search);

  const url = `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/bank-transactions?${params}`;

  return requestJson("Get bank statement transactions", url, { signal });
}

// ============================================================
// CSV EXPORT
// ============================================================

export async function exportTransactionsCsv(
  jobId,
  { source, status, signal } = {},
) {
  const exportPath = transactionExportPaths[source];

  if (!exportPath) {
    throw new Error("Choose a valid transaction source to export.");
  }

  if (!jobId) {
    throw new Error("Run a reconciliation before exporting transactions.");
  }

  if (!status) {
    throw new Error("Choose a transaction status before exporting.");
  }

  const params = new URLSearchParams({ status });

  const url = `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/${exportPath}/export?${params}`;

  let response;

  for (let attempt = 0; ; attempt += 1) {
    if (signal?.aborted) {
      throw new DOMException("Request aborted.", "AbortError");
    }

    try {
      response = await fetch(url, {
        signal,
        credentials: "include",
        headers: { Accept: "text/csv" },
      });

      if (isRetryableStatus(response.status) && attempt < MAX_RETRIES) {
        await wait(getRetryDelay(response, attempt), signal);
        continue;
      }

      break;
    } catch (error) {
      const aborted = signal?.aborted || error?.name === "AbortError";

      if (aborted || !isNetworkError(error) || attempt >= MAX_RETRIES) {
        throw error;
      }

      await wait(BASE_RETRY_DELAY * 2 ** attempt, signal);
    }
  }

  if (!response.ok) {
    throw new Error(await getExportErrorMessage(response));
  }

  const fallbackFilename = `${exportPath}-${status.toLowerCase().replaceAll("_", "-")}.csv`;

  const filename = getExportFilename(response, fallbackFilename);

  const blob = await response.blob();

  return {
    blob,
    filename,
  };
}

export async function exportAllPayoutsCsv(jobId, { status, signal } = {}) {
  if (!jobId) {
    throw new Error("Run a reconciliation before exporting.");
  }

  if (!status) {
    throw new Error("Choose a transaction status before exporting.");
  }

  const params = new URLSearchParams({ status });

  const url = `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/all-payouts/export?${params}`;

  const response = await fetch(url, {
    signal,
    credentials: "include",
    headers: { Accept: "text/csv" },
  });

  if (!response.ok) {
    throw new Error(await getExportErrorMessage(response));
  }

  return {
    blob: await response.blob(),
    filename: getExportFilename(
      response,
      `all-payouts-${status.toLowerCase()}.csv`,
    ),
  };
}
