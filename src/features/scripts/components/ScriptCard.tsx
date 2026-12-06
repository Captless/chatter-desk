import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import {
  Archive,
  ArchiveRestore,
  Copy,
  GripVertical,
  History,
  Pencil,
  Send,
  Star,
  Trash2,
} from "lucide-react";
import type { Category, Script } from "../../../lib/db/schema";
import { COPY_SUCCESS_MESSAGE, copyText } from "../../../lib/clipboard";
import { deriveLabel } from "../../../lib/text";
import { userMessage } from "../../../lib/errors";
import { Badge } from "../../../components/ui/Badge";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { useToast } from "../../../components/ui/toast-context";
import { cx } from "../../../lib/cx";
import { RecordUsageDialog } from "../../usage/components/RecordUsageDialog";
import { ScriptEditorDialog } from "./ScriptEditorDialog";
import { ScriptHistoryDialog } from "./ScriptHistoryDialog";
import {
  deleteScript,
  setScriptArchived,
  setScriptFavorite,
} from "../services/scripts-service";
import styles from "./ScriptCard.module.css";

type DropEdge = "before" | "after" | null;

type ScriptCardProps = {
  script: Script;
  category: Category | null;
  showCategory?: boolean;
  editingOrder?: boolean;
  draggable?: boolean;
  isDragging?: boolean;
  highlighted?: boolean;
  dropEdge?: DropEdge;
  onDragStart?: (event: DragEvent<HTMLLIElement>) => void;
  onDragOver?: (event: DragEvent<HTMLLIElement>) => void;
  onDrop?: (event: DragEvent<HTMLLIElement>) => void;
  onDragEnd?: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLLIElement>) => void;
};

export function ScriptCard({
  script,
  category,
  showCategory = false,
  editingOrder = false,
  draggable = false,
  isDragging = false,
  highlighted = false,
  dropEdge = null,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onKeyDown,
}: ScriptCardProps) {
  const toast = useToast();
  const [recordOpen, setRecordOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const cardRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (highlighted) {
      cardRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [highlighted]);

  const label = deriveLabel(script.text, 50);
  const showMeta =
    (showCategory && category) ||
    script.subcategory ||
    script.tags.length > 0 ||
    script.status === "archived";

  async function handleCopy() {
    try {
      await copyText(script.text);
      toast.notify(COPY_SUCCESS_MESSAGE, "success");
    } catch (error) {
      toast.notify(userMessage(error, "Could not copy to the clipboard."), "error");
    }
  }

  async function handleFavorite() {
    setFavoriteBusy(true);
    try {
      await setScriptFavorite(script.id, !script.isFavorite);
      toast.notify(
        script.isFavorite ? "Removed from favorites." : "Added to favorites.",
        "success",
      );
    } catch (error) {
      toast.notify(userMessage(error, "Could not update the favorite state."), "error");
    } finally {
      setFavoriteBusy(false);
    }
  }

  async function handleArchive() {
    const archiving = script.status !== "archived";
    setArchiveBusy(true);
    try {
      await setScriptArchived(script.id, archiving);
      toast.notify(archiving ? "Script archived." : "Script restored.", "success");
    } catch (error) {
      toast.notify(
        userMessage(error, "Could not change the script archive state."),
        "error",
      );
    } finally {
      setArchiveBusy(false);
    }
  }

  async function handleDelete() {
    setDeleteBusy(true);
    try {
      await deleteScript(script.id);
      toast.notify("Script deleted.", "success");
      setDeleteConfirmOpen(false);
    } catch (error) {
      toast.notify(userMessage(error, "Could not delete the script."), "error");
      setDeleteConfirmOpen(false);
      setDeleteBusy(false);
    }
  }

  return (
    <li
      ref={cardRef}
      className={cx(
        styles.card,
        editingOrder && styles.editing,
        isDragging && styles.dragging,
        highlighted && styles.highlight,
        dropEdge === "before" && styles.dropBefore,
        dropEdge === "after" && styles.dropAfter,
      )}
      draggable={draggable}
      tabIndex={editingOrder ? 0 : undefined}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      onKeyDown={onKeyDown}
    >
      <div className={styles.top}>
        {editingOrder && (
          <span className={styles.grip} aria-hidden>
            <GripVertical size={16} />
          </span>
        )}

        <div className={styles.main}>
          <div className={styles.header}>
            <span className={styles.preview}>{script.text}</span>

            {script.isFavorite && (
              <span className={styles.star} role="img" aria-label="Favorite">
                <Star size={12} fill="currentColor" aria-hidden />
              </span>
            )}
          </div>

          <div className={styles.metaRow}>
            {showMeta && (
              <div className={styles.meta}>
                {showCategory && category && (
                  <Badge variant="accent">{category.name}</Badge>
                )}
                {script.subcategory && (
                  <Badge variant="neutral">{script.subcategory}</Badge>
                )}
                {script.tags.map((tag) => (
                  <Badge key={tag} variant="neutral">
                    {tag}
                  </Badge>
                ))}
                {script.status === "archived" && <Badge variant="outline">Archived</Badge>}
              </div>
            )}

            <div className={styles.actions}>
              <button
                type="button"
                className={styles.action}
                aria-label={`Copy ${label}`}
                title={`Copy ${label}`}
                onClick={() => void handleCopy()}
              >
                <Copy size={13} aria-hidden />
                Copy
              </button>
              <button
                type="button"
                className={styles.action}
                onClick={() => setRecordOpen(true)}
              >
                <Send size={13} aria-hidden />
                Record usage
              </button>
              <button
                type="button"
                className={styles.action}
                onClick={() => setEditOpen(true)}
              >
                <Pencil size={13} aria-hidden />
                Edit
              </button>
              <button
                type="button"
                className={styles.action}
                aria-pressed={script.isFavorite}
                disabled={favoriteBusy}
                onClick={() => void handleFavorite()}
              >
                <Star
                  size={13}
                  fill={script.isFavorite ? "currentColor" : "none"}
                  aria-hidden
                />
                Favorite
              </button>
              <button
                type="button"
                className={styles.action}
                disabled={archiveBusy}
                onClick={() => void handleArchive()}
              >
                {script.status === "archived" ? (
                  <ArchiveRestore size={13} aria-hidden />
                ) : (
                  <Archive size={13} aria-hidden />
                )}
                {script.status === "archived" ? "Restore" : "Archive"}
              </button>
              <button
                type="button"
                className={styles.action}
                onClick={() => setHistoryOpen(true)}
              >
                <History size={13} aria-hidden />
                History
              </button>
              <button
                type="button"
                className={cx(styles.action, styles.actionDanger)}
                onClick={() => setDeleteConfirmOpen(true)}
              >
                <Trash2 size={13} aria-hidden />
                Delete
              </button>
            </div>
          </div>
        </div>
      </div>

      {recordOpen && (
        <RecordUsageDialog
          preset={{ script: script }}
          onClose={() => setRecordOpen(false)}
        />
      )}

      {editOpen && (
        <ScriptEditorDialog script={script} onClose={() => setEditOpen(false)} />
      )}

      {historyOpen && (
        <ScriptHistoryDialog
          script={script}
          category={category}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      <ConfirmDialog
        open={deleteConfirmOpen}
        title="Delete this script?"
        description="This permanently removes the script. Recorded usage keeps its snapshots in fan history."
        confirmLabel="Delete script"
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteConfirmOpen(false)}
        busy={deleteBusy}
        destructive
      />
    </li>
  );
}
