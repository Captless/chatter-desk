import { useState, type DragEvent, type KeyboardEvent } from "react";
import { Check, FileText, GripVertical, SearchX } from "lucide-react";
import type { ScriptListItem } from "../library";
import { pluralize } from "../../../lib/text";
import { userMessage } from "../../../lib/errors";
import { Button } from "../../../components/ui/Button";
import { EmptyState } from "../../../components/ui/EmptyState";
import { useToast } from "../../../components/ui/toast-context";
import { ScriptCard } from "./ScriptCard";
import { reorderScripts } from "../services/scripts-service";
import styles from "./CategoryOverview.module.css";

type CategoryOverviewProps = {
  categoryId: string;
  categoryName: string;
  items: ScriptListItem[];
  isLoading: boolean;
  query: string;
  showArchived: boolean;
  highlightId?: string | null;
};

type DropTarget = {
  id: string;
  after: boolean;
};

export function CategoryOverview({
  categoryId,
  categoryName,
  items,
  isLoading,
  query,
  showArchived,
  highlightId = null,
}: CategoryOverviewProps) {
  const toast = useToast();
  const [editingOrder, setEditingOrder] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);

  const canReorder = !isLoading && !query.trim() && !showArchived && items.length > 1;
  const orderEditing = editingOrder && canReorder;

  async function persistOrder(orderedIds: string[]) {
    if (savingOrder) return;

    setSavingOrder(true);
    try {
      await reorderScripts(categoryId, orderedIds);
    } catch (error) {
      toast.notify(userMessage(error, "Could not save the new order."), "error");
    } finally {
      setSavingOrder(false);
    }
  }

  function handleDragStart(event: DragEvent<HTMLLIElement>, id: string) {
    if (!orderEditing) return;
    setDraggedId(id);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
  }

  function handleDragOver(event: DragEvent<HTMLLIElement>, id: string) {
    if (!orderEditing || savingOrder) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const bounds = event.currentTarget.getBoundingClientRect();
    setDropTarget({
      id,
      after: event.clientY > bounds.top + bounds.height / 2,
    });
  }

  function handleDrop(event: DragEvent<HTMLLIElement>, targetId: string) {
    event.preventDefault();
    const activeId = draggedId;
    setDropTarget(null);
    setDraggedId(null);

    if (!orderEditing || !activeId || activeId === targetId) return;

    const ids = items.map((item) => item.script.id);
    const remaining = ids.filter((id) => id !== activeId);
    const targetIndex = remaining.indexOf(targetId);
    if (targetIndex < 0) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const insertAt = targetIndex + (event.clientY > bounds.top + bounds.height / 2 ? 1 : 0);
    remaining.splice(insertAt, 0, activeId);
    void persistOrder(remaining);
  }

  function handleKeyboardMove(id: string, direction: -1 | 1) {
    if (!orderEditing || savingOrder) return;

    const ids = items.map((item) => item.script.id);
    const from = ids.indexOf(id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= ids.length) return;

    const next = [...ids];
    const [moved] = next.splice(from, 1);
    if (!moved) return;
    next.splice(to, 0, moved);
    void persistOrder(next);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLLIElement>, id: string) {
    if (!orderEditing || event.target !== event.currentTarget || !event.altKey) return;

    if (event.key === "ArrowUp") {
      event.preventDefault();
      handleKeyboardMove(id, -1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      handleKeyboardMove(id, 1);
    }
  }

  return (
    <section className={styles.overview} aria-label={`${categoryName} scripts`}>
      <div className={styles.head}>
        <span className={styles.count}>
          {isLoading ? "Loading…" : pluralize(items.length, "script")}
        </span>
        {canReorder && (
          <Button
            size="sm"
            variant={orderEditing ? "primary" : "secondary"}
            aria-pressed={orderEditing}
            onClick={() => setEditingOrder((editing) => !editing)}
          >
            {orderEditing ? (
              <Check size={14} aria-hidden />
            ) : (
              <GripVertical size={14} aria-hidden />
            )}
            {orderEditing ? "Done" : "Edit order"}
          </Button>
        )}
      </div>

      {orderEditing && (
        <p className={styles.hint}>
          Drag cards to reorder. Focus a card and press Alt+↑/↓ to move it.
        </p>
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          compact
          icon={query.trim() || showArchived ? SearchX : FileText}
          title={
            query.trim()
              ? "No matching scripts"
              : showArchived
                ? "No archived scripts here"
                : "No scripts in this category"
          }
          description={
            query.trim()
              ? "Try different words or clear the search."
              : "Add a script here, or choose another category."
          }
        />
      ) : (
        <ul
          className={styles.cards}
          aria-label={`${categoryName} scripts`}
          aria-busy={isLoading || savingOrder || undefined}
        >
          {items.map((item) => (
            <ScriptCard
              key={item.script.id}
              script={item.script}
              category={item.category}
              editingOrder={orderEditing}
              draggable={orderEditing && !savingOrder}
              highlighted={highlightId === item.script.id}
              isDragging={item.script.id === draggedId}
              dropEdge={
                dropTarget?.id === item.script.id
                  ? dropTarget.after
                    ? "after"
                    : "before"
                  : null
              }
              onDragStart={(event) => handleDragStart(event, item.script.id)}
              onDragOver={(event) => handleDragOver(event, item.script.id)}
              onDrop={(event) => handleDrop(event, item.script.id)}
              onDragEnd={() => {
                setDraggedId(null);
                setDropTarget(null);
              }}
              onKeyDown={(event) => handleKeyDown(event, item.script.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
