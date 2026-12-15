import { useEffect, useState } from "react";
import { Download, Search, X } from "lucide-react";
import { settlements, reverseSettlement } from "../../services/settlementsApi";
import TransactionTable from "../tables/TransactionTable";
import "../pages/SettlementPage.css";
import "./TransactionTabs.css";

import {
  createManualSettlement,
  deleteBankTransaction,
  exportTransactionsCsv,
  getBankTransactions,
  getCompanies,
  getFundRequests,
  getVaTransactions,
  getPayouts,
  getNxpayouts,
  getUpiPayouts,
} from "../../services/reconciliationApi";

const SOURCES = {
  "Fund Request": {
    api: getFundRequests,
    statuses: ["Unmatched", "Rejected"],
  },
  "VA Transfer": {
    api: getVaTransactions,
    statuses: ["Unmatched"],
  },
  Payout: {
    api: getPayouts,
    statuses: ["Unmatched", "Rejected"],
  },
  NXPayout: {
    api: getNxpayouts,
    statuses: ["Unmatched", "Rejected"],
  },
  "UPI Payout": {
    api: getUpiPayouts,
    statuses: ["Unmatched", "Rejected"],
  },
  "Account Statement": {
    api: getBankTransactions,
    statuses: ["Unmatched"],
  },
};

async function fetchSettlements(jobId, status, page, limit, { signal } = {}) {
  if (typeof jobId !== "string" || !jobId.trim()) {
    throw new Error("Valid Job ID is required.");
  }

  const response = await settlements({
    jobId,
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

export default function Mode2TransactionTabs({
  jobId,
  isWaitingForSummary = false,
  summaryStatus = "",
  jobStatusMessage = "",
  onNotify,
}) {
  const [fetchedCompanies, setFetchedCompanies] = useState([]);
  const [selectedSource, setSelectedSource] = useState("Fund Request");
  const [activeStatus, setActiveStatus] = useState("Unmatched");

  const [transactions, setTransactions] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [settlementModal, setSettlementModal] = useState(null);
  const [modalCompanyId, setModalCompanyId] = useState("");
  const [modalBankTxnId, setModalBankTxnId] = useState("");
  const [unmatchedBankTxns, setUnmatchedBankTxns] = useState([]);
  const [isLoadingBankTxns, setIsLoadingBankTxns] = useState(false);
  const [isBankSuggestionsOpen, setIsBankSuggestionsOpen] = useState(false);

  const [activeTab, setActiveTab] = useState("transactions");

  const [settlementHistory, setSettlementHistory] = useState([]);
  const [settlementPage, setSettlementPage] = useState(1);
  const [settlementPageSize, setSettlementPageSize] = useState(25);
  const [settlementTotalPages, setSettlementTotalPages] = useState(0);
  const [isLoadingSettlementHistory, setIsLoadingSettlementHistory] =
    useState(false);
  const [settlementHistoryError, setSettlementHistoryError] = useState("");
  const [reversingSettlementId, setReversingSettlementId] = useState("");

  const [bankTxnPage, setBankTxnPage] = useState(1);
  const [bankTxnTotalPages, setBankTxnTotalPages] = useState(0);

  const [bankTxnSearchQuery, setBankTxnSearchQuery] = useState("");
  const [debouncedBankTxnSearch, setDebouncedBankTxnSearch] = useState("");
  const [modalRemarks, setModalRemarks] = useState("");
  const [modalError, setModalError] = useState("");
  const [isSubmittingSettlement, setIsSubmittingSettlement] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [reloadTrigger, setReloadTrigger] = useState(0);
  const [error, setError] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  const normalizedStatus = String(summaryStatus).trim().toUpperCase();

  const persistenceStatus = {
    PENDING: {
      label: "Pending",
      message: "Waiting for persistence...",
    },
    SAVING: {
      label: "Saving",
      message: "Saving reconciliation records...",
    },
    COMPLETED: {
      label: "Completed",
      message: "Persistence completed successfully.",
    },
    FAILED: {
      label: "Failed",
      message: jobStatusMessage || "Persistence failed.",
    },
  }[normalizedStatus];

  const statusMessage = jobStatusMessage || persistenceStatus?.message || "";

  const statusTone =
    normalizedStatus === "COMPLETED"
      ? "completed"
      : normalizedStatus === "FAILED"
        ? "failed"
        : normalizedStatus === "SAVING"
          ? "saving"
          : "pending";

  // Debounce search input.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchText.trim());
      setPage(1);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedBankTxnSearch(bankTxnSearchQuery);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [bankTxnSearchQuery]);

  useEffect(() => {
    setSettlementPage(1);
  }, [settlementPageSize]);

  useEffect(() => {
    const settlementTabs = [
      "all-settlements",
      "reversed-settlements",
      "manual-settlements",
    ];

    if (!settlementTabs.includes(activeTab)) return;

    if (!jobId) {
      setSettlementHistory([]);
      setSettlementHistoryError(
        "Run a reconciliation to view settlement records.",
      );
      return;
    }

    const controller = new AbortController();
    let isCurrentRequest = true;

    const loadSettlementHistory = async () => {
      setIsLoadingSettlementHistory(true);
      setSettlementHistoryError("");
      setSettlementHistory([]);

      try {
        const status =
          activeTab === "all-settlements"
            ? "all"
            : activeTab === "reversed-settlements"
              ? "reversed"
              : "manual";

        const response = await fetchSettlements(
          jobId,
          status,
          settlementPage,
          settlementPageSize,
          { signal: controller.signal },
        );

        if (isCurrentRequest) {
          setSettlementHistory(response.items);
          setSettlementTotalPages(
            Math.max(1, Number(response.total_pages) || 1),
          );
        }
      } catch (error) {
        if (
          isCurrentRequest &&
          !(error instanceof Error && error.name === "AbortError")
        ) {
          setSettlementHistoryError(
            error instanceof Error
              ? error.message
              : "Unable to load settlement records.",
          );
        }
      } finally {
        if (isCurrentRequest) {
          setIsLoadingSettlementHistory(false);
        }
      }
    };

    void loadSettlementHistory();

    return () => {
      isCurrentRequest = false;
      controller.abort();
    };
  }, [activeTab, jobId, settlementPage, settlementPageSize, reloadTrigger]);

  useEffect(() => {
    if (!settlementModal || !jobId) return undefined;

    let cancelled = false;

    const loadBankTransactions = async () => {
      setIsLoadingBankTxns(true);

      try {
        const response = await getBankTransactions(jobId, {
          status: "NOT_FOUND",
          page: bankTxnPage,
          limit: 100,
          search: debouncedBankTxnSearch,
        });

        if (cancelled) return;

        setUnmatchedBankTxns(
          Array.isArray(response?.items) ? response.items : [],
        );

        setBankTxnTotalPages(Number(response?.total_pages ?? 0));
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load unmatched bank transactions:", error);
          setUnmatchedBankTxns([]);
          setBankTxnTotalPages(0);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingBankTxns(false);
        }
      }
    };

    void loadBankTransactions();

    return () => {
      cancelled = true;
    };
  }, [jobId, settlementModal, bankTxnPage, debouncedBankTxnSearch]);

  // Load transactions whenever the selection changes.
  useEffect(() => {
    if (activeTab !== "transactions") return;

    if (!jobId || isWaitingForSummary) {
      setTransactions([]);
      setTotal(0);
      setTotalPages(0);
      return undefined;
    }

    const controller = new AbortController();
    let isCurrentRequest = true;

    async function loadTransactions() {
      setIsLoading(true);
      setError("");

      try {
        const apiStatus =
          activeStatus === "Unmatched"
            ? "NOT_FOUND"
            : activeStatus.toUpperCase();

        const getTransactions = SOURCES[selectedSource].api;

        const response = await getTransactions(jobId, {
          status: apiStatus,
          page,
          limit: pageSize,
          search: debouncedSearch,
          signal: controller.signal,
        });

        if (!Array.isArray(response?.items)) {
          throw new Error("Invalid transaction API response.");
        }

        if (isCurrentRequest) {
          setTransactions(response.items.map(mapMode2Transaction));
          setTotal(Number(response.total ?? response.items.length));
          setTotalPages(
            Number(
              response.total_pages ??
                Math.ceil(Number(response.total ?? 0) / pageSize),
            ),
          );
        }
      } catch (err) {
        if (isCurrentRequest && err?.name !== "AbortError") {
          setTransactions([]);
          setTotal(0);
          setTotalPages(0);

          const message =
            err instanceof Error ? err.message : "Unable to load transactions.";

          setError(message);
          onNotify?.("error", message);
        }
      } finally {
        if (isCurrentRequest) {
          setIsLoading(false);
        }
      }
    }

    void loadTransactions();

    return () => {
      isCurrentRequest = false;
      controller.abort();
    };
  }, [
    jobId,
    selectedSource,
    activeStatus,
    activeTab,
    page,
    pageSize,
    debouncedSearch,
    isWaitingForSummary,
    onNotify,
    reloadTrigger,
  ]);

  useEffect(() => {
    let isCurrent = true;

    const loadAllCompanies = async () => {
      try {
        let all = [];
        let currentPage = 1;
        let totalPages = 1;

        do {
          const response = await getCompanies({
            page: currentPage,
            limit: 500,
          });

          if (!isCurrent) return;

          const items = Array.isArray(response?.items) ? response.items : [];

          all = all.concat(items);
          totalPages = Number(response?.total_pages ?? 1);
          currentPage += 1;
        } while (currentPage <= totalPages && isCurrent);

        if (isCurrent) {
          setFetchedCompanies(all);
        }
      } catch (error) {
        console.error("Failed to load companies:", error);
        onNotify?.("error", "Unable to load companies for manual settlement.");
      }
    };

    void loadAllCompanies();

    return () => {
      isCurrent = false;
    };
  }, [onNotify]);

  const handleDeleteBankTransaction = async (
    transactionJobId,
    bankTransactionId,
  ) => {
    if (!transactionJobId || !bankTransactionId) {
      onNotify?.("error", "Job ID or Bank Transaction ID is missing.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete bank transaction ${bankTransactionId}?`,
    );

    if (!confirmed) return;

    try {
      await deleteBankTransaction(transactionJobId, bankTransactionId);

      onNotify?.(
        "success",
        `Bank transaction ${bankTransactionId} deleted successfully.`,
      );

      setReloadTrigger((current) => current + 1);
    } catch (error) {
      console.error("Delete failed:", error);
      onNotify?.("error", "Failed to delete bank transaction.");
    }
  };

  const handleSettle = (transaction) => {
    if (!["Fund Request", "VA Transfer"].includes(selectedSource)) {
      onNotify?.(
        "info",
        "Manual settlement is only supported for Fund Request and VA Transfer.",
      );
      return;
    }

    const primaryId = String(
      transaction.sourceTransactionId ??
        transaction.rawItem?.source_transaction_id ??
        "",
    ).trim();

    if (!primaryId) {
      onNotify?.("error", "Primary transaction ID is missing.");
      return;
    }

    setSettlementModal({
      primaryId,
      primaryType:
        selectedSource === "VA Transfer" ? "va_transaction" : "fund_request",
    });

    setModalCompanyId(
      availableCompanies.length === 1
        ? String(
            availableCompanies[0].company_id ?? availableCompanies[0].id ?? "",
          )
        : "",
    );

    setModalBankTxnId("");
    setBankTxnSearchQuery("");
    setBankTxnPage(1);
    setIsBankSuggestionsOpen(false);
    setModalRemarks("");
    setModalError("");
  };

  const handleReverseSettlement = async (record) => {
    const settlementId = record?.settlement_id;

    if (!settlementId || reversingSettlementId) return;

    const confirmed = window.confirm(
      `Are you sure you want to reverse settlement ${settlementId}?`,
    );

    if (!confirmed) return;

    setReversingSettlementId(String(settlementId));

    try {
      await reverseSettlement(settlementId);

      onNotify?.(
        "success",
        `Settlement ${settlementId} reversed successfully.`,
      );

      setReloadTrigger((value) => value + 1);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to reverse settlement.";

      onNotify?.("error", `Could not reverse settlement: ${message}`);
    } finally {
      setReversingSettlementId("");
    }
  };

  const handleConfirmSettlement = async (event) => {
    event?.preventDefault();

    if (isSubmittingSettlement || !settlementModal || !jobId) return;

    setModalError("");

    if (!modalCompanyId) {
      setModalError("Please select a settlement company.");
      return;
    }

    const bankTransactionId = modalBankTxnId.trim();

    if (!bankTransactionId) {
      setModalError("Bank Transaction ID is required.");
      return;
    }

    const payload = {
      primary: {
        transaction_type: settlementModal.primaryType,
        transaction_id: settlementModal.primaryId,
      },
      company_id: modalCompanyId,
      counterpart: {
        transaction_type: "bank",
        transaction_id: bankTransactionId,
      },
      remarks: modalRemarks.trim(),
    };

    setIsSubmittingSettlement(true);

    try {
      await createManualSettlement(jobId, payload);

      onNotify?.(
        "success",
        `Transaction ${settlementModal.primaryId} settled successfully.`,
      );

      setSettlementModal(null);
      setModalCompanyId("");
      setModalBankTxnId("");
      setModalRemarks("");
      setReloadTrigger((current) => current + 1);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to settle transaction.";

      setModalError(message);
      onNotify?.("error", `Settlement failed: ${message}`);
    } finally {
      setIsSubmittingSettlement(false);
    }
  };

  const handleSourceChange = (source) => {
    setSelectedSource(source);
    setActiveStatus(SOURCES[source].statuses[0]);
    setPage(1);
    setSearchText("");
    setDebouncedSearch("");
    setTransactions([]);
  };

  const handleStatusChange = (status) => {
    setActiveStatus(status);
    setPage(1);
    setTransactions([]);
  };

  const handleExport = async () => {
    if (!jobId || isExporting) return;

    setIsExporting(true);

    try {
      const { blob, filename } = await exportTransactionsCsv(jobId, {
        source: selectedSource,
        status:
          activeStatus === "Unmatched"
            ? "NOT_FOUND"
            : activeStatus.toUpperCase(),
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      onNotify?.("success", "Transaction CSV downloaded.");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to export transactions.";

      onNotify?.("error", message);
    } finally {
      setIsExporting(false);
    }
  };

  const isSearchPending = searchText.trim() !== debouncedSearch;
  const isTableLoading = isWaitingForSummary || isLoading || isSearchPending;

  const availableCompanies = fetchedCompanies;

  return (
    <section className="transactions-card">
      <div className="section-heading table-title">
        <div>
          <h3>Organization Transaction Records</h3>
          <p>View reconciliation records by transaction source</p>
        </div>

        <div className="mode2-export-actions">
          {jobId && persistenceStatus && (
            <div
              className={`mode2-persistence-status mode2-persistence-${statusTone}`}
              role="status"
              aria-live="polite"
            >
              <div className="mode2-persistence-indicator" />

              <div className="mode2-persistence-details">
                <strong>{persistenceStatus.label}</strong>
                <span>{jobStatusMessage || persistenceStatus.message}</span>
              </div>
            </div>
          )}

          <button
            className="export-btn"
            type="button"
            onClick={handleExport}
            disabled={!jobId || isTableLoading || isExporting}
          >
            <Download size={16} />
            {isExporting ? "Exporting..." : "Export CSV"}
          </button>
        </div>
      </div>

      {activeTab === "transactions" && (
        <div className="transaction-tabs">
          {Object.keys(SOURCES).map((source) => (
            <button
              key={source}
              type="button"
              className={selectedSource === source ? "tab active" : "tab"}
              onClick={() => handleSourceChange(source)}
            >
              {source}
            </button>
          ))}
        </div>
      )}

      {activeTab === "transactions" && (
        <div className="transaction-tabs">
          {SOURCES[selectedSource].statuses.map((status) => (
            <button
              key={status}
              type="button"
              className={activeStatus === status ? "tab active" : "tab"}
              onClick={() => handleStatusChange(status)}
            >
              {status}
            </button>
          ))}
        </div>
      )}

      <div className="transaction-tabs">
        {[
          { id: "transactions", label: "Transactions" },
          { id: "all-settlements", label: "All Settlements" },
          { id: "reversed-settlements", label: "Reversed Settlements" },
          { id: "manual-settlements", label: "Manual Settlements" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={activeTab === tab.id ? "tab active" : "tab"}
            onClick={() => {
              setActiveTab(tab.id);
              setSettlementPage(1);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "transactions" && (
        <>
          <div className="transaction-search-row">
            <div className="transaction-search-control">
              <Search size={17} aria-hidden="true" />

              <input
                type="text"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Search ID, reference, amount, user, bank..."
                autoComplete="off"
              />

              {searchText && (
                <button
                  className="transaction-search-clear"
                  type="button"
                  onClick={() => setSearchText("")}
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          <div className="transaction-table-meta">
            <span className="transaction-count transaction-count-neutral">
              {isTableLoading
                ? "Loading transactions..."
                : `${total} transactions`}
            </span>

            <span>Scroll horizontally to view all fields</span>
          </div>

          {!jobId && !isWaitingForSummary && (
            <p className="session-note">
              Run a reconciliation to view transactions.
            </p>
          )}

          {error && (
            <p className="upload-submit-error" role="alert">
              Could not load transactions: {error}
            </p>
          )}

          <TransactionTable
            id="mode2-transaction-records-table"
            mode="mode2"
            transactions={transactions}
            isLoading={isTableLoading}
            emptyMessage={
              debouncedSearch
                ? "No transactions match your search."
                : "No transactions found."
            }
            isSettlementDisabled={selectedSource === "Account Statement"}
            onSettle={handleSettle}
            onDelete={handleDeleteBankTransaction}
            jobId={jobId}
          />

          {jobId && (
            <div className="transaction-pagination">
              <label>
                Rows per page
                <select
                  value={pageSize}
                  disabled={isTableLoading}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(1);
                  }}
                >
                  {[10, 25, 50, 100].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>

              <div className="transaction-pagination-controls">
                <span>
                  Page {page} of {Math.max(totalPages, 1)}
                </span>

                <button
                  type="button"
                  disabled={page <= 1 || isTableLoading}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </button>

                <button
                  type="button"
                  disabled={page >= totalPages || isTableLoading}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {activeTab !== "transactions" && (
        <div className="settlement-history-panel">
          <div className="transaction-table-meta">
            <span className="transaction-count transaction-count-neutral">
              {activeTab === "all-settlements"
                ? "All Settlements"
                : activeTab === "reversed-settlements"
                  ? "Reversed Settlements"
                  : "Manual Settlements"}
            </span>

            <span>
              {isLoadingSettlementHistory
                ? "Loading records..."
                : `${settlementHistory.length} records`}
            </span>
          </div>

          {settlementHistoryError ? (
            <p className="session-note" role="alert">
              {settlementHistoryError}
            </p>
          ) : isLoadingSettlementHistory ? (
            <p className="session-note" role="status">
              Loading settlement records...
            </p>
          ) : settlementHistory.length === 0 ? (
            <p className="session-note">
              No settlement records found for this tab.
            </p>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Transaction ID</th>
                    <th>Row Number</th>
                    <th>Reference Number</th>
                    <th>Source Amount</th>
                    <th>Source User</th>
                    <th>Source Date</th>
                    <th>Source Status</th>
                    <th>Source Bank</th>
                    <th>Payment Mode</th>
                    <th>Virtual Account Number</th>
                    <th>ACSMT Row</th>
                    <th>ACSMT Bank</th>
                    <th>ACSMT UTR</th>
                    <th>ACSMT Reference Number</th>
                    <th>ACSMT Amount</th>
                    <th>ACSMT User</th>
                    <th>ACSMT Date</th>
                    <th>ACSMT Narration</th>
                    <th>Reference Status</th>
                    <th>Amount Status</th>
                    <th>User Status</th>
                    <th>Date Status</th>
                    <th>Final Status</th>
                    <th>Remark</th>
                    <th>Settlement ID</th>
                    <th>Settled By</th>
                    <th>Settled At</th>
                    {(activeTab === "all-settlements" ||
                      activeTab === "manual-settlements") && <th>Action</th>}
                  </tr>
                </thead>

                <tbody>
                  {settlementHistory.map((record, index) => (
                    <tr
                      key={
                        record.settlement_id ||
                        record.id ||
                        record["Transaction ID"] ||
                        index
                      }
                    >
                      <td>{record["Transaction ID"] ?? "—"}</td>
                      <td>{record["Row Number"] ?? "—"}</td>
                      <td>{record["Reference Number"] ?? "—"}</td>
                      <td>{record["Source Amount"] ?? "—"}</td>
                      <td>{record["Source User"] ?? "—"}</td>
                      <td>{record["Source Date"] ?? "—"}</td>
                      <td>{record["Source Status"] ?? "—"}</td>
                      <td>{record["Source Bank"] ?? "—"}</td>
                      <td>{record["Payment Mode"] ?? "—"}</td>
                      <td>{record["Virtual Account Number"] ?? "—"}</td>
                      <td>{record["ACSMT Row"] ?? "—"}</td>
                      <td>{record["ACSMT Bank"] ?? "—"}</td>
                      <td>{record["ACSMT UTR"] ?? "—"}</td>
                      <td>{record["ACSMT Reference Number"] ?? "—"}</td>
                      <td>{record["ACSMT Amount"] ?? "—"}</td>
                      <td>{record["ACSMT User"] ?? "—"}</td>
                      <td>{record["ACSMT Date"] ?? "—"}</td>
                      <td>{record["ACSMT Narration"] ?? "—"}</td>
                      <td>{record["Reference Status"] ?? "—"}</td>
                      <td>{record["Amount Status"] ?? "—"}</td>
                      <td>{record["User Status"] ?? "—"}</td>
                      <td>{record["Date Status"] ?? "—"}</td>
                      <td>{record["Final Status"] ?? "—"}</td>
                      <td>{record["Remark"] ?? "—"}</td>
                      <td>{record.settlement_id || record.id || "—"}</td>
                      <td>{record.settled_by ?? "—"}</td>
                      <td>{record.settled_at ?? "—"}</td>

                      {(activeTab === "all-settlements" ||
                        activeTab === "manual-settlements") && (
                        <td>
                          {record.settled_by == null ||
                          String(record.settled_by).trim() === "" ? (
                            "—"
                          ) : (
                            <button
                              type="button"
                              className="tab"
                              disabled={Boolean(reversingSettlementId)}
                              onClick={() => handleReverseSettlement(record)}
                            >
                              {reversingSettlementId ===
                              String(record.settlement_id)
                                ? "Reversing..."
                                : "Reverse"}
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab !== "transactions" && (
        <div className="transaction-pagination">
          <div>
            <span>Rows per page</span>
            <select
              value={settlementPageSize}
              onChange={(event) =>
                setSettlementPageSize(Number(event.target.value))
              }
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              className="pagination-button"
              disabled={settlementPage <= 1 || isLoadingSettlementHistory}
              onClick={() => setSettlementPage((p) => p - 1)}
            >
              Previous
            </button>

            <span className="pagination-current">
              Page {settlementPage} of {settlementTotalPages}
            </span>

            <button
              type="button"
              className="pagination-button"
              disabled={
                settlementPage >= settlementTotalPages ||
                isLoadingSettlementHistory
              }
              onClick={() => setSettlementPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}

      {settlementModal && (
        <div
          className="upload-modal-backdrop settlement-preview-backdrop"
          onClick={(event) => {
            if (
              event.target === event.currentTarget &&
              !isSubmittingSettlement
            ) {
              setSettlementModal(null);
              setModalError("");
            }
          }}
        >
          <form
            className="upload-modal settlement-preview-modal"
            onSubmit={handleConfirmSettlement}
            noValidate
            role="dialog"
            aria-modal="true"
            aria-labelledby="manual-settlement-modal-title"
          >
            <header className="upload-modal-header">
              <div>
                <span className="upload-modal-eyebrow">MANUAL SETTLEMENT</span>
                <h2 id="manual-settlement-modal-title">
                  Settle Unmatched Transaction
                </h2>
                <p>Link this transaction to a bank transaction.</p>
              </div>

              <button
                type="button"
                className="upload-modal-close"
                onClick={() => {
                  setSettlementModal(null);
                  setModalError("");
                }}
                disabled={isSubmittingSettlement}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </header>

            <div className="upload-modal-content settlement-modal-scrollable">
              {modalError && (
                <div className="company-error-banner" role="alert">
                  {modalError}
                </div>
              )}

              <div className="settlement-preview-details">
                <div>
                  <dt>Primary Transaction ID</dt>
                  <dd>{settlementModal.primaryId}</dd>
                </div>
                <div>
                  <dt>Primary Transaction Type</dt>
                  <dd>{settlementModal.primaryType}</dd>
                </div>
              </div>

              <div className="settlement-field-group">
                <label htmlFor="settlement-company-select">Company *</label>

                <select
                  id="settlement-company-select"
                  className="settlement-modal-input"
                  value={modalCompanyId}
                  onChange={(event) => setModalCompanyId(event.target.value)}
                  disabled={isSubmittingSettlement}
                  required
                >
                  <option value="">Select company</option>
                  {availableCompanies.map((company) => {
                    const companyId = company.company_id ?? company.id;

                    return (
                      <option key={companyId} value={companyId}>
                        {company.name}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="settlement-field-group">
                <label htmlFor="settlement-bank-id-input">
                  Search Bank Transactions *
                </label>

                <input
                  id="settlement-bank-id-input"
                  type="text"
                  className="settlement-modal-input"
                  value={modalBankTxnId}
                  onChange={(event) => {
                    setModalBankTxnId(event.target.value);
                    setBankTxnSearchQuery(event.target.value);
                    setBankTxnPage(1);
                    setModalError("");
                    setIsBankSuggestionsOpen(true);
                  }}
                  onFocus={() => setIsBankSuggestionsOpen(true)}
                  placeholder="Search by transaction ID, reference or narration"
                  disabled={isSubmittingSettlement}
                  autoComplete="off"
                />

                {isBankSuggestionsOpen && (
                  <div className="bank-transaction-suggestions">
                    {isLoadingBankTxns ? (
                      <p>Loading bank transactions...</p>
                    ) : unmatchedBankTxns.length === 0 ? (
                      <p>No matching bank transactions found.</p>
                    ) : (
                      unmatchedBankTxns.map((txn) => (
                        <button
                          key={txn.bank_transaction_id}
                          type="button"
                          className="bank-transaction-suggestion"
                          onClick={() => {
                            setModalBankTxnId(String(txn.bank_transaction_id));
                            setBankTxnSearchQuery("");
                            setBankTxnPage(1);
                            setIsBankSuggestionsOpen(false);
                            setModalError("");
                          }}
                          disabled={isSubmittingSettlement}
                        >
                          <strong>
                            Transaction ID: {txn.bank_transaction_id}
                          </strong>

                          <span>{txn.bank_narration || "No narration"}</span>

                          <span>Reference: {txn.bank_reference || "—"}</span>

                          <span>UTR: {txn.bank_utr || "—"}</span>

                          <span>
                            Amount: ₹
                            {Number(txn.bank_amount || 0).toLocaleString(
                              "en-IN",
                            )}
                          </span>

                          <span>Date: {txn.bank_date || "—"}</span>

                          <span>Bank: {txn.bank_name || "—"}</span>
                        </button>
                      ))
                    )}
                    {bankTxnTotalPages > 1 && (
                      <div className="bank-transaction-pagination">
                        <button
                          type="button"
                          onClick={() =>
                            setBankTxnPage((page) => Math.max(1, page - 1))
                          }
                          disabled={bankTxnPage <= 1 || isLoadingBankTxns}
                        >
                          Previous
                        </button>

                        <span>
                          Page {bankTxnPage} of {bankTxnTotalPages}
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            setBankTxnPage((page) =>
                              Math.min(bankTxnTotalPages, page + 1),
                            )
                          }
                          disabled={
                            bankTxnPage >= bankTxnTotalPages ||
                            isLoadingBankTxns
                          }
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <input type="hidden" value={modalBankTxnId} required />
              </div>

              <div className="settlement-field-group">
                <label htmlFor="settlement-remarks">Remarks</label>

                <textarea
                  id="settlement-remarks"
                  className="settlement-modal-input"
                  value={modalRemarks}
                  onChange={(event) => setModalRemarks(event.target.value)}
                  placeholder="Enter remarks (optional)"
                  disabled={isSubmittingSettlement}
                  rows={3}
                />
              </div>
            </div>

            <footer className="upload-modal-footer">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setSettlementModal(null)}
                disabled={isSubmittingSettlement}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="settle-button"
                disabled={isSubmittingSettlement}
              >
                {isSubmittingSettlement ? "Settling..." : "Confirm Settlement"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </section>
  );
}
