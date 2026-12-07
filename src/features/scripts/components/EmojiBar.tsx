import { useEffect, useRef, useState, type DragEvent } from "react";
import { Check, Plus, Trash2, X } from "lucide-react";
import { userMessage } from "../../../lib/errors";
import { cx } from "../../../lib/cx";
import { Button } from "../../../components/ui/Button";
import { IconButton } from "../../../components/ui/IconButton";
import { useToast } from "../../../components/ui/toast-context";
import { useEmojiPins } from "../hooks/useEmojiPins";
import {
  addEmojiPin,
  clearEmojiPins,
  removeEmojiPin,
  reorderEmojiPins,
} from "../services/emoji-service";
import type { EmojiGroup } from "./emojiData";
import styles from "./EmojiBar.module.css";

type EmojiBarProps = {
  /** Inserts the emoji into the script text at the caret. */
  onInsert: (emoji: string) => void;
};

export function EmojiBar({ onInsert }: EmojiBarProps) {
  const toast = useToast();
  const pins = useEmojiPins();
  const [editing, setEditing] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [groups, setGroups] = useState<EmojiGroup[] | null>(null);
  const [groupsFailed, setGroupsFailed] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; after: boolean } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pickerOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setPickerOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPickerOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [pickerOpen]);

  async function openPicker() {
    setPickerOpen(true);
    if (groups || groupsFailed) return;

    try {
      const data = await import("./emojiData");
      setGroups(data.EMOJI_GROUPS);
    } catch {
      setGroupsFailed(true);
      toast.notify("Could not load the emoji list.", "error");
      setPickerOpen(false);
    }
  }

  async function handlePick(emoji: string) {
    if (busy) return;

    setBusy(true);
    try {
      // The picker stays open so several emojis can be pinned in a row.
      await addEmojiPin(emoji);
    } catch (error) {
      toast.notify(userMessage(error, "Could not pin that emoji."), "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(id: string) {
    if (busy) return;
    try {
      await removeEmojiPin(id);
    } catch (error) {
      toast.notify(userMessage(error, "Could not remove that emoji."), "error");
    }
  }

  async function handleClearAll() {
    if (busy) return;

    setBusy(true);
    try {
      await clearEmojiPins();
      toast.notify("Pinned emojis cleared.", "success");
      setPickerOpen(false);
    } catch (error) {
      toast.notify(userMessage(error, "Could not clear the pinned emojis."), "error");
    } finally {
      setBusy(false);
    }
  }

  function exitEditMode() {
    setEditing(false);
    setPickerOpen(false);
    setDraggedId(null);
    setDropTarget(null);
  }

  function handleDragStart(event: DragEvent<HTMLSpanElement>, id: string) {
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", id);
    }
    setDraggedId(id);
  }

  function handleDragEnd() {
    setDraggedId(null);
    setDropTarget(null);
  }

  function handleDragOver(event: DragEvent<HTMLSpanElement>, id: string) {
    if (draggedId === null || draggedId === id) return;

    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "move";
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const after = event.clientX > rect.left + rect.width / 2;
    setDropTarget((current) =>
      current?.id === id && current.after === after ? current : { id, after },
    );
  }

  async function handleDrop(event: DragEvent<HTMLSpanElement>, targetId: string) {
    const id = draggedId;
    handleDragEnd();
    if (!id || id === targetId) return;

    const ordered = (pins ?? []).map((pin) => pin.id);
    const next = ordered.filter((candidate) => candidate !== id);
    let index = next.indexOf(targetId);
    if (index < 0) return;

    const rect = event.currentTarget.getBoundingClientRect();
    if (event.clientX > rect.left + rect.width / 2) index += 1;
    next.splice(index, 0, id);

    try {
      await reorderEmojiPins(next);
    } catch (error) {
      toast.notify(userMessage(error, "Could not save the emoji order."), "error");
    }
  }

  return (
    <div ref={rootRef} className={styles.bar} aria-label="Pinned emojis">
      <div className={styles.chips}>
        {pins === undefined ? null : pins.length === 0 ? (
          <p className={styles.empty}>No pinned emojis yet.</p>
        ) : (
          pins.map((pin) => (
            <span
              key={pin.id}
              className={cx(
                styles.chip,
                editing && styles.chipEditable,
                draggedId === pin.id && styles.chipDragging,
                dropTarget?.id === pin.id &&
                  (dropTarget.after ? styles.dropAfter : styles.dropBefore),
              )}
              draggable={editing && !busy}
              onDragStart={(event) => handleDragStart(event, pin.id)}
              onDragEnd={handleDragEnd}
              onDragOver={(event) => handleDragOver(event, pin.id)}
              onDrop={(event) => void handleDrop(event, pin.id)}
            >
              <button
                type="button"
                className={styles.insert}
                title={`Insert ${pin.emoji}`}
                aria-label={`Insert ${pin.emoji}`}
                onClick={() => onInsert(pin.emoji)}
              >
                {pin.emoji}
              </button>
              {editing && (
                <button
                  type="button"
                  className={styles.remove}
                  title={`Remove ${pin.emoji}`}
                  aria-label={`Remove ${pin.emoji}`}
                  disabled={busy}
                  onClick={() => void handleRemove(pin.id)}
                >
                  <X size={11} aria-hidden />
                </button>
              )}
            </span>
          ))
        )}
      </div>

      {editing ? (
        <div className={styles.editControls}>
          <div className={styles.addWrap}>
            <Button
              size="sm"
              aria-expanded={pickerOpen}
              aria-haspopup="dialog"
              disabled={busy}
              onClick={() => (pickerOpen ? setPickerOpen(false) : void openPicker())}
            >
              {pickerOpen ? <X size={14} aria-hidden /> : <Plus size={14} aria-hidden />}
              {pickerOpen ? "Close" : "Add emoji"}
            </Button>

            {pickerOpen && (
              <div className={styles.picker} role="dialog" aria-label="Pick an emoji">
                {groups === null ? (
                  <p className={styles.loading}>
                    {groupsFailed ? "Emoji list is unavailable." : "Loading emojis…"}
                  </p>
                ) : (
                  groups.map((group) => (
                    <section key={group.label}>
                      <h3 className={styles.groupLabel}>{group.label}</h3>
                      <div className={styles.grid}>
                        {group.emojis.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            className={styles.option}
                            title={`Pin ${emoji}`}
                            aria-label={`Pin ${emoji}`}
                            disabled={busy}
                            onClick={() => void handlePick(emoji)}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </section>
                  ))
                )}
              </div>
            )}
          </div>

          <Button
            size="sm"
            variant="danger"
            disabled={busy || !pins?.length}
            onClick={() => void handleClearAll()}
          >
            <Trash2 size={14} aria-hidden />
            Clear all
          </Button>
          <Button size="sm" variant="primary" onClick={exitEditMode}>
            <Check size={14} aria-hidden />
            Done
          </Button>
        </div>
      ) : (
        <div className={styles.addWrap}>
          <IconButton
            size="sm"
            label={editing ? "Close emoji editor" : "Edit emoji list"}
            aria-expanded={editing}
            aria-haspopup="dialog"
            disabled={busy}
            onClick={() => setEditing((open) => !open)}
          >
            <Plus size={15} aria-hidden />
          </IconButton>
        </div>
      )}
    </div>
  );
}
