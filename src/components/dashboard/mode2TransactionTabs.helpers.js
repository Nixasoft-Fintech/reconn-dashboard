import { getManualSettlements } from "../../services/reconciliation/manualSettlements.js";

async function fetchSettlements(jobId, status, page, limit, { signal } = {}) {
  if (typeof jobId !== "string" || !jobId.trim()) {
    throw new Error("Valid Job ID is required.");
  }

  const response = await getManualSettlements(jobId, {
    page,
    limit,
    status: status || "all",
    signal,
  });

  if (!Array.isArray(response?.items)) {
    throw new Error("Settlement API must return an items array.");
  }

  return response;
}

function mapMode2Transaction(item) {
  const sourceData = item.source_data ?? {};
  const bankData = item.bank_data ?? {};

  const isExcluded = item.final_status === "EXCLUDED_BY_STATUS";

  return {
    rawItem: item,

    sourceType: item.source_type,
    sourceTransactionId: item.source_transaction_id,
    bankTransactionId: item.bank_transaction_id,

    // Organization transaction details
    txnId: sourceData.TxnID ?? item.source_transaction_id ?? "—",
    apiTxnId: sourceData.APITxnID ?? "—",
    sourceUtr: sourceData.UTR ?? "—",
    vendor: sourceData.VENDOR ?? "—",
    username: sourceData.Username ?? item.source_user ?? "—",
    sourceAmount: sourceData.Amount ?? item.source_amount ?? "—",
    charge: sourceData.Charge ?? "—",
    requestStatus: sourceData.Status ?? item.source_status ?? "—",
    product:
      sourceData.Product ?? sourceData._product ?? item.source_type ?? "—",

    // Bank statement details
    bankDate: item.bank_date ?? item.bank_value_date ?? "",
    bankUtr: item.bank_utr ?? "",
    bankReference: item.bank_reference ?? "",
    bankDescription:
      item.bank_narration ??
      bankData.Particulars ??
      bankData.Narration ??
      bankData["Transaction Description"] ??
      "",
    bankAmount: item.bank_amount ?? "",
    bankDirection: item.bank_direction ?? "",
    bankStatus:
      item.bank_status ??
      bankData["Transaction Status"] ??
      item.bank_status ??
      "",
    bankProduct:
      bankData["Product Name"] ?? bankData.Product ?? item.bank_format ?? "",

    // Display-only lookup metadata
    accountLookupStatus:
      item.account_lookup_status ??
      (isExcluded ? "NO_UNIQUE_MATCH" : "NOT_APPLICABLE"),

    finalStatus: item.final_status ?? item.status,
    status: item.final_status ?? item.status,

    remark:
      item.exception_reason ??
      sourceData.Remark ??
      sourceData.Description ??
      "",
  };
}

export { fetchSettlements, mapMode2Transaction };
