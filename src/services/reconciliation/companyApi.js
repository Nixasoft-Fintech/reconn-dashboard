import { apiBaseUrl, requestJson } from "./client.js";

// ============================================================
// COMPANY MANAGEMENT
// ============================================================

export async function getCompanies({ page = 1, limit = 100, signal } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  const url = `${apiBaseUrl}/api/companies?${params}`;

  return requestJson("Get companies", url, { signal });
}

export async function createCompany({ name, alias }, { signal } = {}) {
  const url = `${apiBaseUrl}/api/companies`;

  return requestJson("Create company", url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ name, alias }),
    signal,
  });
}

export async function deletecompany({ companyId }, { signal } = {}) {
  if (!companyId) {
    throw new Error("Company ID is required.");
  }

  const url = `${apiBaseUrl}/api/companies/${encodeURIComponent(companyId)}`;

  return requestJson("Delete company", url, {
    method: "DELETE",
    signal,
  });
}

export async function updateCompany(
  { companyId, name, alias },
  { signal } = {},
) {
  if (!companyId) {
    throw new Error("Company ID is required.");
  }

  const url = `${apiBaseUrl}/api/companies/${encodeURIComponent(companyId)}`;

  return requestJson("Update company", url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ name, alias }),
    signal,
  });
}
