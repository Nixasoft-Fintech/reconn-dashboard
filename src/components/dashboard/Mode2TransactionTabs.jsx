import { useEffect, useState } from "react";
import { Download, Search, X } from "lucide-react";

import TransactionTable from "../tables/TransactionTable";
import "./TransactionTabs.css";

import {
  exportTransactionsCsv,
  getBankTransactions,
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

function mapMode2Transaction(item) {
  const extractedReference = Array.isArray(item.bank_extracted_references)
    ? item.bank_extracted_references[0]
    : "";

  return {
    rawItem: item,
    sourceType: item.source_type,
    sourceTransactionId: item.source_transaction_id,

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
  const [selectedSource, setSelectedSource] = useState("Fund Request");
  const [activeStatus, setActiveStatus] = useState("Unmatched");

  const [transactions, setTransactions] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [isLoading, setIsLoading] = useState(false);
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

  // Load transactions whenever the selection changes.
  useEffect(() => {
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
    page,
    pageSize,
    debouncedSearch,
    isWaitingForSummary,
    onNotify,
  ]);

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
          {isTableLoading ? "Loading transactions..." : `${total} transactions`}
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
    </section>
  );
}
