import { useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import type { UsageHistoryRow } from "../hooks/useUsageHistory";
import { formatDateTime } from "../../../lib/dates";
import { userMessage } from "../../../lib/errors";
import { Badge } from "../../../components/ui/Badge";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { IconButton } from "../../../components/ui/IconButton";
import { useToast } from "../../../components/ui/toast-context";
import { deleteUsageEvent } from "../services/usage-service";
import styles from "./UsageHistoryList.module.css";

type UsageHistoryListProps = {
  rows: UsageHistoryRow[];
  emptyState: ReactNode;
};

const TYPE_LABEL = {
  original: "As written",
  edited: "Edited",
  custom: "Custom",
} as const;

export function UsageHistoryList({ rows, emptyState }: UsageHistoryListProps) {
  const toast = useToast();
  const [deleteTarget, setDeleteTarget] = useState<UsageHistoryRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (rows.length === 0) {
    return <>{emptyState}</>;
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteUsageEvent(deleteTarget.event.id);
      toast.notify("Usage record deleted. The script and fan were kept.", "success");
      setDeleteTarget(null);
    } catch (error) {
      toast.notify(userMessage(error, "Could not delete the usage record."), "error");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <ul className={styles.list}>
        {rows.map((row) => (
          <li key={row.event.id} className={styles.card}>
            <p className={styles.text}>{row.event.textSnapshot}</p>

            <div className={styles.metaRow}>
              <div className={styles.meta}>
                <Badge variant={row.event.usageType === "original" ? "outline" : "neutral"}>
                  {TYPE_LABEL[row.event.usageType]}
                </Badge>
                {row.event.categoryName && (
                  <Badge variant="accent">{row.event.categoryName}</Badge>
                )}
                {row.script?.status === "archived" && (
                  <Badge variant="warning">Archived script</Badge>
                )}
              </div>

              <div className={styles.side}>
                <time className={styles.time} dateTime={row.event.usedAt}>
                  {formatDateTime(row.event.usedAt)}
                </time>
                <IconButton
                  size="sm"
                  variant="danger"
                  label={`Delete record from ${formatDateTime(row.event.usedAt)}`}
                  onClick={() => setDeleteTarget(row)}
                >
                  <Trash2 size={14} aria-hidden />
                </IconButton>
              </div>
            </div>

            {row.event.note && (
              <p className={styles.note}>
                <span className={styles.noteLabel}>Note</span>
                {row.event.note}
              </p>
            )}
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this usage record?"
        description="Only this event is removed. The script and fan stay, and their other history is untouched."
        confirmLabel="Delete record"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
        busy={deleting}
        destructive
      />
    </>
  );
}
