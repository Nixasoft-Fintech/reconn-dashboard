import { apiBaseUrl } from "./client.js";

// ============================================================
// RECONCILIATION STATUS STREAM (SSE)
// ============================================================

export function openReconciliationStatusStream(
  jobId,
  { onMessage, onError, onOpen, onProtocolError } = {},
) {
  if (!jobId) {
    throw new Error("A job ID is required to open the status stream.");
  }

  const url = `${apiBaseUrl}/api/reconciliation/${encodeURIComponent(jobId)}/events`;

  const source = new EventSource(url, {
    withCredentials: true,
  });

  const handleEvent = (event) => {
    let payload;

    try {
      payload = JSON.parse(event.data);

      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new Error("Status event must contain a JSON object.");
      }
    } catch (error) {
      onProtocolError?.(error);
      return;
    }

    try {
      onMessage?.(payload);
    } catch {
      // Keep the SSE connection alive if a UI callback fails.
    }
  };

  source.addEventListener("status", handleEvent);
  source.onmessage = handleEvent;

  source.onopen = (event) => {
    onOpen?.(event);
  };

  source.onerror = (event) => {
    onError?.(event, source.readyState);
  };

  return source;
}
