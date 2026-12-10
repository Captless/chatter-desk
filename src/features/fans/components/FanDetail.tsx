import { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  History,
  Pencil,
  SearchX,
  Send,
  Trash2,
  UserRound,
} from "lucide-react";
import { formatDateTime } from "../../../lib/dates";
import { containsSearch, pluralize } from "../../../lib/text";
import { userMessage } from "../../../lib/errors";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { IconButton } from "../../../components/ui/IconButton";
import { EmptyState } from "../../../components/ui/EmptyState";
import { SearchField } from "../../../components/ui/SearchField";
import { useToast } from "../../../components/ui/toast-context";
import { deleteFan, setFanArchived } from "../services/fans-service";
import { useFanHistory } from "../../usage/hooks/useUsageHistory";
import { RecordUsageDialog } from "../../usage/components/RecordUsageDialog";
import { UsageHistoryList } from "../../usage/components/UsageHistoryList";
import { FanEditorDialog } from "./FanEditorDialog";
import styles from "./FanDetail.module.css";

type FanDetailProps = {
  fanId: string | null;
  onClearSelection: () => void;
};

export function FanDetail({ fanId, onClearSelection }: FanDetailProps) {
  const toast = useToast();
  const { fan, rows, isLoading } = useFanHistory(fanId);
  const [editorOpen, setEditorOpen] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState("");
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const filteredRows = useMemo(() => {
    if (!historyQuery.trim()) return rows;
    return rows.filter(
      (row) =>
        containsSearch(row.event.textSnapshot, historyQuery) ||
        containsSearch(row.script?.text ?? "", historyQuery) ||
        containsSearch(row.event.categoryName ?? "", historyQuery) ||
        (row.script?.tags.some((tag) => containsSearch(tag, historyQuery)) ?? false) ||
        containsSearch(row.event.note ?? "", historyQuery),
    );
  }, [rows, historyQuery]);

  if (isLoading) {
    return (
      <div className={styles.detail} aria-busy="true" aria-label="Loading fan">
        <div className={styles.loading}>
          <div className={`${styles.skeleton} ${styles.skeletonShort}`} />
          <div className={`${styles.skeleton} ${styles.skeletonTitle}`} />
          <div className={`${styles.skeleton} ${styles.skeletonWide}`} />
          <div className={`${styles.skeleton} ${styles.skeletonWide}`} />
        </div>
      </div>
    );
  }

  if (!fan) {
    return (
      <div className={styles.detail}>
        <EmptyState
          compact
          icon={UserRound}
          title="Fan not available"
          description="They may have been removed, or the link is out of date."
          action={
            <Button onClick={onClearSelection}>
              <ArrowLeft size={14} aria-hidden />
              Back to fans
            </Button>
          }
        />
      </div>
    );
  }

  const isArchived = fan.status === "archived";
  const lastUsedAt = rows[0]?.event.usedAt ?? null;

  async function restoreFan() {
    if (!fan) return;
    try {
      await setFanArchived(fan.id, false);
      toast.notify("Fan restored.", "success");
      onClearSelection();
    } catch (error) {
      toast.notify(userMessage(error, "Could not restore the fan."), "error");
    }
  }

  async function confirmArchive() {
    if (!fan) return;
    setArchiveBusy(true);
    try {
      await setFanArchived(fan.id, true);
      toast.notify("Fan archived. Their usage records are untouched.", "success");
      setArchiveConfirmOpen(false);
      onClearSelection();
    } catch (error) {
      toast.notify(userMessage(error, "Could not archive the fan."), "error");
      setArchiveConfirmOpen(false);
      setArchiveBusy(false);
    }
  }

  async function confirmDelete() {
    if (!fan) return;
    setDeleteBusy(true);
    try {
      await deleteFan(fan.id);
      toast.notify("Fan deleted. Their usage records are kept.", "success");
      setDeleteConfirmOpen(false);
      onClearSelection();
    } catch (error) {
      toast.notify(userMessage(error, "Could not delete the fan."), "error");
      setDeleteConfirmOpen(false);
      setDeleteBusy(false);
    }
  }

  return (
    <div className={styles.detail}>
      <div className={styles.topRow}>
        <div className={styles.identity}>
          <div className={styles.badges}>
            {isArchived && <Badge variant="warning">Archived</Badge>}
          </div>
          <h2 className={styles.title}>{fan.displayName}</h2>
          <p className={styles.meta}>
            {rows.length > 0 && lastUsedAt
              ? `${pluralize(rows.length, "record")} · Last used ${formatDateTime(lastUsedAt)}`
              : "No usage recorded in this app."}
          </p>
        </div>

        <div className={styles.actions}>
          {!isArchived && (
            <Button size="sm" variant="primary" onClick={() => setRecordOpen(true)}>
              <Send size={14} aria-hidden />
              Record usage
            </Button>
          )}
          <Button size="sm" onClick={() => setEditorOpen(true)}>
            <Pencil size={14} aria-hidden />
            Edit
          </Button>
          {isArchived ? (
            <Button size="sm" onClick={() => void restoreFan()}>
              <ArchiveRestore size={14} aria-hidden />
              Restore
            </Button>
          ) : (
            <IconButton label="Archive fan" onClick={() => setArchiveConfirmOpen(true)}>
              <Archive size={16} aria-hidden />
            </IconButton>
          )}
          <IconButton
            label="Delete fan"
            variant="danger"
            onClick={() => setDeleteConfirmOpen(true)}
          >
            <Trash2 size={16} aria-hidden />
          </IconButton>
        </div>
      </div>

      {fan.note && (
        <section className={styles.noteCard} aria-label="Fan note">
          <span className={styles.noteLabel}>Note</span>
          <p className={styles.noteText}>{fan.note}</p>
        </section>
      )}

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h3 className={styles.sectionTitle}>
            History
            <Badge variant="outline">{pluralize(rows.length, "record")}</Badge>
          </h3>
        </div>

        {rows.length > 3 && (
          <SearchField
            className={styles.historySearch}
            label="Search history"
            placeholder="Search scripts, categories, tags, or text…"
            value={historyQuery}
            onValueChange={setHistoryQuery}
          />
        )}

        <UsageHistoryList
          rows={filteredRows}
          emptyState={
            <EmptyState
              compact
              icon={historyQuery.trim() ? SearchX : History}
              title={historyQuery.trim() ? "No matching records" : "No history yet"}
              description={
                historyQuery.trim()
                  ? "Try a different script, category, tag, or clear the search."
                  : "Messages sent outside Chatter Desk are not tracked automatically."
              }
            />
          }
        />
      </section>

      {editorOpen && <FanEditorDialog fan={fan} onClose={() => setEditorOpen(false)} />}

      {recordOpen && (
        <RecordUsageDialog preset={{ fan }} onClose={() => setRecordOpen(false)} />
      )}

      <ConfirmDialog
        open={archiveConfirmOpen}
        title="Archive this fan?"
        description="They leave the active list. Their usage records stay readable and are never deleted."
        confirmLabel="Archive fan"
        onConfirm={() => void confirmArchive()}
        onCancel={() => setArchiveConfirmOpen(false)}
        busy={archiveBusy}
        destructive
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        title="Delete this fan?"
        description="This permanently removes the fan. Usage records stay, but their name shows as Unknown fan in script history."
        confirmLabel="Delete fan"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteConfirmOpen(false)}
        busy={deleteBusy}
        destructive
      />
    </div>
  );
}
