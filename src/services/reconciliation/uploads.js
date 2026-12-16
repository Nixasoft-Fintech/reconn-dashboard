
import { apiBaseUrl } from "./client.js";

// ============================================================
// RECONCILIATION UPLOAD
// ============================================================

export async function submitReconciliation({
  fundFiles = [],
  vaFiles = [],
  statementFiles = [],
  onUploadProgress,
}) {
  const formData = new FormData();

  fundFiles.forEach((file) => {
    formData.append("fund_request_file", file);
  });

  vaFiles.forEach((file) => {
    formData.append("va_transaction_file", file);
  });

  statementFiles.forEach((file) => {
    formData.append("bank_statement_file", file);
  });

  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();

    request.open("POST", `${apiBaseUrl}/api/reconcile`);
    request.withCredentials = true;

    request.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable) return;

      const progress = Math.min(
        100,
        Math.round((event.loaded / event.total) * 100),
      );

      onUploadProgress?.(progress);
    });

    request.addEventListener("load", () => {
      let data;

      try {
        data = JSON.parse(request.responseText);
      } catch {
        if (request.status >= 200 && request.status < 300) {
          reject(
            new Error("The reconciliation API returned an invalid response."),
          );
          return;
        }
      }

      if (request.status < 200 || request.status >= 300) {
        const detail = data?.detail;

        const message = Array.isArray(detail)
          ? detail.map((item) => item.msg).join(", ")
          : detail;

        reject(new Error(message || `Request failed (${request.status}).`));
        return;
      }

      if (!data || typeof data !== "object") {
        reject(
          new Error("The reconciliation API returned an invalid response."),
        );
        return;
      }

      resolve(data);
    });

    request.addEventListener("error", () => {
      reject(new Error("Network error while uploading reconciliation files."));
    });

    request.addEventListener("abort", () => {
      reject(new Error("The reconciliation file upload was aborted."));
    });

    request.addEventListener("timeout", () => {
      reject(new Error("Reconciliation upload timed out."));
    });

    request.send(formData);
  });
}

export async function submitMode2Reconciliation({
  organizationReportFile,
  bankStatementFiles = [],
  transactionType = "all",
}) {
  if (!organizationReportFile) {
    throw new Error("Organization report is required.");
  }

  if (bankStatementFiles.length === 0) {
    throw new Error("Upload at least one bank statement.");
  }

  const formData = new FormData();

  formData.append("organization_report_file", organizationReportFile);

  bankStatementFiles.forEach((file) => {
    formData.append("bank_statement_file", file);
  });

  formData.append("transaction_type", transactionType);

  const response = await fetch(`${apiBaseUrl}/api/reconcile`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error("Invalid response from reconciliation API.");
  }

  if (!response.ok) {
    throw new Error(data?.detail || `Request failed (${response.status}).`);
  }

  return data;
}
