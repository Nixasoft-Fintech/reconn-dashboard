
import { apiBaseUrl, requestJson } from "./client.js";

// ============================================================
// BANK TRANSACTIONS
// ============================================================

export async function deleteBankTransaction(
  jobId,
  bankTransactionId,
  { signal } = {},
) {
  if (!jobId) {
    throw new Error("A job ID is required.");
  }

  if (!bankTransactionId) {
    throw new Error("A bank transaction ID is required.");
  }

  const url = `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/bank-transactions/${encodeURIComponent(bankTransactionId)}`;

  return requestJson("Delete bank transaction", url, {
    method: "DELETE",
    signal,
  });
}
