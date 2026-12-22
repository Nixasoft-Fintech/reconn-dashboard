import { useState } from "react";
import { cleanupExpiredReconciliations } from "../../services";
import { Trash2 } from "lucide-react";

function CleanupExpiredButton({ notify }) {
  const [isCleaning, setIsCleaning] = useState(false);

  const handleCleanup = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to delete all expired reconciliation data?",
    );

    if (!confirmed) return;

    try {
      setIsCleaning(true);

      const response = await cleanupExpiredReconciliations();

      notify("success", response.message || "Cleanup completed successfully.");
    } catch (error) {
      notify(
        "error",
        error.message || "Failed to clean expired reconciliation data.",
      );
    } finally {
      setIsCleaning(false);
    }
  };

  return (
    <button
      type="button"
      className="cleanup-expired-btn"
      onClick={handleCleanup}
      disabled={isCleaning}
    >
      <Trash2 size={16} />
      <span>{isCleaning ? "Cleaning..." : "Cleanup expired data"}</span>
    </button>
  );
}

export default CleanupExpiredButton;
