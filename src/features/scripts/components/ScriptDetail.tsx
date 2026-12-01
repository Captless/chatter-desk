import { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Copy,
  FileQuestion,
  History,
  Pencil,
  Send,
  Star,
  Trash2,
} from "lucide-react";
import { copyText } from "../../../lib/clipboard";
import { pluralize } from "../../../lib/text";
import { userMessage } from "../../../lib/errors";
import { ActionMenu } from "../../../components/ui/ActionMenu";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { EmptyState } from "../../../components/ui/EmptyState";
import { useToast } from "../../../components/ui/toast-context";
import { useScriptDetail } from "../hooks/useScriptDetail";
import {
  deleteScript,
  setScriptArchived,
  setScriptFavorite,
} from "../services/scripts-service";
import { useScriptHistory } from "../../usage/hooks/useUsageHistory";
import { RecordUsageDialog } from "../../usage/components/RecordUsageDialog";
import { ScriptHistoryDialog } from "./ScriptHistoryDialog";
import { ScriptEditorDialog } from "./ScriptEditorDialog";
import styles from "./ScriptDetail.module.css";

type ScriptDetailProps = {
  scriptId: string | null;
  onClearSelection: () => void;
};

export function ScriptDetail({ scriptId, onClearSelection }: ScriptDetailProps) {
  const toast = useToast();
  const { script, category, isLoading } = useScriptDetail(scriptId);
  const { rows: usageRows, isLoading: historyLoading } = useScriptHistory(scriptId);

  const [editorOpen, setEditorOpen] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);

  const historyFans = useMemo(() => {
    const byFan = new Map<string, string>();

    for (const row of usageRows) {
      const key = row.fan?.id ?? "unknown";
      if (!byFan.has(key)) {
        byFan.set(key, row.fan?.displayName ?? "Unknown fan");
      }
    }

    return [...byFan.entries()];
  }, [usageRows]);

  if (isLoading) {
    return (
      <div className={styles.detail} aria-busy="true" aria-label="Loading script">
        <div className={styles.loading}>
          <div className={`${styles.skeleton} ${styles.skeletonShort}`} />
          <div className={`${styles.skeleton} ${styles.skeletonTitle}`} />
          <div className={styles.skeletonCard} />
          <div className={`${styles.skeleton} ${styles.skeletonWide}`} />
          <div className={`${styles.skeleton} ${styles.skeletonWide}`} />
        </div>
      </div>
    );
  }

  if (!script) {
    return (
      <div className={styles.detail}>
        <EmptyState
          compact
          icon={FileQuestion}
          title="Script not available"
          description="It may have been removed, or the link is out of date."
          action={<Button onClick={onClearSelection}>Back to scripts</Button>}
        />
      </div>
    );
  }

  const isArchived = script.status === "archived";

  async function handleCopy(text: string, label: string) {
    try {
      await copyText(text);
      toast.notify(`${label} copied to clipboard.`, "success");
    } catch (error) {
      toast.notify(userMessage(error, "Could not copy to the clipboard."), "error");
    }
  }

  async function toggleFavorite() {
    if (!script) return;
    setFavoriteBusy(true);
    try {
      await setScriptFavorite(script.id, !script.isFavorite);
    } catch (error) {
      toast.notify(userMessage(error, "Could not update the favorite."), "error");
    } finally {
      setFavoriteBusy(false);
    }
  }

  async function restoreScript() {
    if (!script) return;
    try {
      await setScriptArchived(script.id, false);
      toast.notify("Script restored.", "success");
      onClearSelection();
    } catch (error) {
      toast.notify(userMessage(error, "Could not restore the script."), "error");
    }
  }

  async function confirmArchive() {
    if (!script) return;
    setArchiveBusy(true);
    try {
      await setScriptArchived(script.id, true);
      toast.notify("Script archived. Its history is untouched.", "success");
      setArchiveConfirmOpen(false);
      onClearSelection();
    } catch (error) {
      toast.notify(userMessage(error, "Could not archive the script."), "error");
      setArchiveConfirmOpen(false);
      setArchiveBusy(false);
    }
  }

  async function confirmDelete() {
    if (!script) return;
    setDeleteBusy(true);
    try {
      await deleteScript(script.id);
      toast.notify("Script deleted.", "success");
      setDeleteConfirmOpen(false);
      onClearSelection();
    } catch (error) {
      toast.notify(userMessage(error, "Could not delete the script."), "error");
      setDeleteConfirmOpen(false);
      setDeleteBusy(false);
    }
  }

  return (
    <div className={styles.detail}>
      <div className={styles.backRow}>
        <Button size="sm" variant="ghost" onClick={onClearSelection}>
          <ArrowLeft size={14} aria-hidden />
          Back to scripts
        </Button>
      </div>

      <div className={styles.topRow}>
        <div className={styles.badges}>
          {category && <Badge variant="accent">{category.name}</Badge>}
          {script.subcategory && <Badge variant="outline">{script.subcategory}</Badge>}
          {isArchived && <Badge variant="warning">Archived</Badge>}
        </div>

        <div className={styles.actions}>
          {!isArchived && (
            <Button size="sm" variant="primary" onClick={() => setRecordOpen(true)}>
              <Send size={14} aria-hidden />
              Record usage
            </Button>
          )}
          <ActionMenu
            label="Script actions"
            items={[
              {
                label: "Edit script",
                icon: <Pencil size={14} aria-hidden />,
                onSelect: () => setEditorOpen(true),
              },
              {
                label: script.isFavorite ? "Remove from favorites" : "Add to favorites",
                icon: <Star size={14} aria-hidden />,
                onSelect: () => void toggleFavorite(),
                disabled: favoriteBusy,
              },
              isArchived
                ? {
                    label: "Restore script",
                    icon: <ArchiveRestore size={14} aria-hidden />,
                    onSelect: () => void restoreScript(),
                  }
                : {
                    label: "Archive script",
                    icon: <Archive size={14} aria-hidden />,
                    onSelect: () => setArchiveConfirmOpen(true),
                    variant: "danger" as const,
                  },
              {
                label: "Delete script",
                icon: <Trash2 size={14} aria-hidden />,
                onSelect: () => setDeleteConfirmOpen(true),
                variant: "danger" as const,
              },
            ]}
          />
        </div>
      </div>

      <section className={styles.textCard} aria-label="Script text">
        <p className={styles.scriptText}>{script.text}</p>
        <div className={styles.textCardFooter}>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void handleCopy(script.text, "Script")}
          >
            <Copy size={14} aria-hidden />
            Copy
          </Button>
        </div>
      </section>

      {script.tags.length > 0 && (
        <div className={styles.tags}>
          {script.tags.map((tag) => (
            <Badge key={tag} variant="neutral">
              {tag}
            </Badge>
          ))}
        </div>
      )}

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h3 className={styles.sectionTitle}>
            History
            <Badge variant="outline">
              {historyLoading ? "…" : pluralize(usageRows.length, "record")}
            </Badge>
          </h3>
          {!historyLoading && usageRows.length > 0 && (
            <Button size="sm" variant="secondary" onClick={() => setHistoryOpen(true)}>
              Open history
            </Button>
          )}
        </div>

        {historyLoading ? (
          <p className={styles.historyLoading} role="status">
            Loading history…
          </p>
        ) : usageRows.length === 0 ? (
          <EmptyState
            compact
            icon={History}
            title="No history yet"
            description="Record a use after you send this message. Each record keeps the exact text."
          />
        ) : (
          <ul className={styles.historyFans} aria-label="Fans in history">
            {historyFans.map(([fanId, fanName]) => (
              <li key={fanId} className={styles.historyFan}>
                {fanName}
              </li>
            ))}
          </ul>
        )}
      </section>

      {editorOpen && (
        <ScriptEditorDialog script={script} onClose={() => setEditorOpen(false)} />
      )}

      {recordOpen && (
        <RecordUsageDialog
          preset={{ script, fan: null }}
          onClose={() => setRecordOpen(false)}
        />
      )}

      {historyOpen && (
        <ScriptHistoryDialog
          script={script}
          category={category}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      <ConfirmDialog
        open={archiveConfirmOpen}
        title="Archive this script?"
        description="It leaves the active library. Recorded usage stays readable and is never deleted."
        confirmLabel="Archive script"
        onConfirm={() => void confirmArchive()}
        onCancel={() => setArchiveConfirmOpen(false)}
        busy={archiveBusy}
        destructive
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        title="Delete this script?"
        description="This permanently removes the script. Recorded usage keeps its snapshots in fan history."
        confirmLabel="Delete script"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteConfirmOpen(false)}
        busy={deleteBusy}
        destructive
      />
    </div>
  );
}
