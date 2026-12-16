import { settlements } from "../../services/settlementsApi";

function formatCurrency(value) {

  const amount = Number(value);

  return Number.isFinite(amount)

    ? new Intl.NumberFormat("en-IN", {

        style: "currency",

        currency: "INR",

        maximumFractionDigits: 2,

      }).format(amount)

    : "—";

}

function formatTransactionDate(dateValue) {

  if (!dateValue) return "—";

  try {

    const d = new Date(dateValue);

    if (Number.isNaN(d.getTime())) return String(dateValue);

    return new Intl.DateTimeFormat("en-IN", {

      day: "numeric",

      month: "short",

      year: "numeric",

      hour: "2-digit",

      minute: "2-digit",

      hour12: true,

    }).format(d);

  } catch {

    return String(dateValue);

  }

}

function mapTransactionStatusClass(value) {
  if (!value) {
    return "";
  }

  const status = String(value).toLowerCase();

  if (/unmatch|mismatch|not_found|fail|error|invalid|duplicate/.test(status)) {
    return "transaction-status-danger";
  }

  if (/not_used/.test(status)) {
    return "transaction-status-warning";
  }

  if (/match|success|approved|pass/.test(status)) {
    return "transaction-status-success";
  }

  return "transaction-status-neutral";
}

function mapTransaction(item, requestedStatus) {
  const extractedReference = Array.isArray(

    item.bank_extracted_references,

  )

    ? item.bank_extracted_references[0]

    : "";

  const finalStatus = String(

    item.final_status ?? requestedStatus,

  ).toUpperCase();

  const bankTxnId =

    item.bank_transaction_id != null

      ? String(item.bank_transaction_id)

      : undefined;

  return {

    rawItem: item,

    sourceType: item.source_type,

    sourceTransactionId: item.source_transaction_id,

    bankSourceFilename: item.bank_source_filename,

    bankRowNumber: item.bank_row_number,

    bankTransactionId: item.bank_transaction_id,

    txnId:

      item.source_transaction_id ??

      bankTxnId ??

      (item.bank_row_number != null

        ? `BANK-${item.bank_row_number}`

        : undefined),

    rowNumber: item.source_row_number,

    refNum:

      item.source_reference_number ?? item.source_reference,

    fundReqAmount: item.source_amount,

    user: item.source_user,

    requestDate:

      item.source_data?.["Date Time"] ??

      item.source_date ??

      "",

    requestStatus: item.source_status,

    sourceBank: item.source_bank,

    paymentMode: item.source_payment_mode,

    virtualAccountNumber: item.source_virtual_account_number,

    accountRow: item.bank_row_number,

    accountBank: item.bank_name,

    accountUtr: item.bank_utr ?? extractedReference,

    accountRefNumber: item.bank_reference ?? extractedReference,

    accountAmount: item.bank_amount,

    accountUser:

      item.bank_user ?? item.bank_account_holder,

    accountDate:

      item.bank_date ?? item.bank_value_date,

    accountNarration:

      item.bank_narration ??

      item.bank_data?.Particulars ??

      "",

    referenceStatus: item.reference_status,

    amountStatus: item.amount_status,

    userStatus: item.user_status,

    dateStatus: item.date_status,

    finalStatus: item.final_status,

    status:

      finalStatus === "MATCHED"

        ? "Matched"

        : "Unmatched",

    remark:

      item.exception_reason ??

      item.source_data?.Remark ??

      item.source_data?.Description ??

      "",

    settleWith: "",

  };

}

function matchesTransactionSearch(transaction, query) {

  return Object.values(transaction).some(

    (value) =>

      (typeof value === "string" || typeof value === "number") &&

      String(value).toLowerCase().includes(query),

  );

}

// ============================================================
// SETTLEMENT HISTORY API
// ============================================================

const SETTLEMENTS_PAGE_LIMIT = 100;

async function fetchSettlements(jobId, status, page, limit, { signal } = {}) {
  if (typeof jobId !== "string" || !jobId.trim()) {
    throw new Error("Valid Job ID is required.");
  }

  const safeStatus = status || "all";

  const response = await settlements({
    jobId,
    page,
    limit,
    status: safeStatus,
    signal,
  });

  if (!Array.isArray(response?.items)) {
    throw new Error("Settlement API must return an items array.");
  }

  return response;
}

export {
  formatCurrency,
  formatTransactionDate,
  mapTransactionStatusClass,
  mapTransaction,
  matchesTransactionSearch,
  SETTLEMENTS_PAGE_LIMIT,
  fetchSettlements,
};
