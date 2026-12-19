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
  const extractedReference = Array.isArray(item.bank_extracted_references)
    ? item.bank_extracted_references[0]
    : "";

  return {
    rawItem: item,
    sourceType: item.source_type,
    sourceTransactionId: item.source_transaction_id,
    bankTransactionId: item.bank_transaction_id,

    txnId:
      item.source_transaction_id ??
      item.bank_transaction_id ??
      (item.bank_row_number != null ? `BANK-${item.bank_row_number}` : "—"),

    rowNumber: item.source_row_number,
    refNum: item.source_reference_number ?? item.source_reference,
    fundReqAmount: item.source_amount,
    user: item.source_user,

    requestDate: item.source_data?.["Date Time"] ?? item.source_date ?? "",

    requestStatus: item.source_status,
    sourceBank: item.source_bank,
    paymentMode: item.source_payment_mode,
    virtualAccountNumber: item.source_virtual_account_number,

    accountRow: item.bank_row_number,
    accountBank: item.bank_name,
    accountUtr: item.bank_utr ?? extractedReference,
    accountRefNumber: item.bank_reference ?? extractedReference,
    accountAmount: item.bank_amount,
    accountUser: item.bank_user ?? item.bank_account_holder,
    accountDate: item.bank_date ?? item.bank_value_date,
    accountStatus: item.bank_status ?? null,

    accountNarration: item.bank_narration ?? item.bank_data?.Particulars ?? "",

    finalStatus: item.final_status ?? item.status,
    status: item.final_status ?? item.status,

    remark:
      item.exception_reason ??
      item.source_data?.Remark ??
      item.source_data?.Description ??
      "",
  };
}


export { fetchSettlements, mapMode2Transaction };
