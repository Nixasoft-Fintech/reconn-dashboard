import { apiBaseUrl } from "./client";
import { requestJson } from "./client";

export async function cleanupExpiredReconciliations() {
  const url = `${apiBaseUrl}/api/admin/cleanup-expired-reconciliations`;

  return requestJson("Cleanup expired reconciliations", url, {
    method: "POST",
  });
}
