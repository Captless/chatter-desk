import { useRef, useState, type FormEvent } from "react";
import { Archive, ArchiveRestore, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import type { Category } from "../../../lib/db/schema";
import { userMessage } from "../../../lib/errors";
import { pluralize } from "../../../lib/text";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { Dialog } from "../../../components/ui/Dialog";
import { IconButton } from "../../../components/ui/IconButton";
import { Input } from "../../../components/ui/Input";
import { useToast } from "../../../components/ui/toast-context";
import { useCategoryUsage } from "../hooks/useCategoryData";
import { categoryInputSchema } from "../schemas";
import {
  createCategory,
  deleteCategory,
  renameCategory,
  setCategoryArchived,
} from "../services/scripts-service";
import styles from "./CategoryManagerDialog.module.css";

type CategoryManagerDialogProps = {
  onClose: () => void;
};

export function CategoryManagerDialog({ onClose }: CategoryManagerDialogProps) {
  const toast = useToast();
  const data = useCategoryUsage();
  const categories = data?.categories ?? [];
  const counts = data?.counts;
  const nameRef = useRef<HTMLInputElement>(null);

  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [manageError, setManageError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAddError(null);

    const parsed = categoryInputSchema.safeParse({ name: newName });
    if (!parsed.success) {
      setAddError(parsed.error.issues[0]?.message ?? "Check the category name.");
      return;
    }

    setAdding(true);
    try {
      await createCategory(parsed.data);
      toast.notify("Category added.", "success");
      setNewName("");
    } catch (error) {
      setAddError(userMessage(error, "Could not add the category."));
    } finally {
      setAdding(false);
    }
  }

  function startRename(category: Category) {
    setEditingId(category.id);
    setEditName(category.name);
    setManageError(null);
  }

  async function handleRename(event: FormEvent<HTMLFormElement>, category: Category) {
    event.preventDefault();
    setManageError(null);

    const parsed = categoryInputSchema.safeParse({ name: editName });
    if (!parsed.success) {
      setManageError(parsed.error.issues[0]?.message ?? "Check the category name.");
      return;
    }

    setBusyId(category.id);
    try {
      await renameCategory(category.id, parsed.data);
      toast.notify("Category renamed.", "success");
      setEditingId(null);
    } catch (error) {
      setManageError(userMessage(error, "Could not rename the category."));
    } finally {
      setBusyId(null);
    }
  }

  async function toggleArchive(category: Category) {
    setManageError(null);
    setBusyId(category.id);
    const archived = category.status === "active";
    try {
      await setCategoryArchived(category.id, archived);
      toast.notify(
        archived ? `"${category.name}" archived.` : `"${category.name}" restored.`,
        "success",
      );
    } catch (error) {
      setManageError(userMessage(error, "Could not change the category."));
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCategory(deleteTarget.id);
      toast.notify(`"${deleteTarget.name}" deleted. Its scripts moved to No category.`, "success");
      setDeleteTarget(null);
    } catch (error) {
      setManageError(userMessage(error, "Could not delete the category."));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Categories"
      description="Archiving hides a category from new scripts. Deleting removes it and moves its scripts to No category."
      width="md"
      initialFocusRef={nameRef}
      footer={
        <Button onClick={onClose}>
          <Check size={14} aria-hidden />
          Done
        </Button>
      }
    >
      <div className={styles.content}>
        <form className={styles.addRow} onSubmit={handleAdd} noValidate>
          <Input
            ref={nameRef}
            value={newName}
            aria-label="New category name"
            placeholder="New category name"
            invalid={Boolean(addError)}
            onChange={(event) => {
              setNewName(event.target.value);
              if (addError) setAddError(null);
            }}
          />
          <Button type="submit" loading={adding} disabled={!newName.trim()}>
            <Plus size={15} aria-hidden />
            Add
          </Button>
        </form>
        {addError && (
          <p className={styles.error} role="alert">
            {addError}
          </p>
        )}

        {manageError && (
          <p className={styles.error} role="alert">
            {manageError}
          </p>
        )}

        {!data && <p className={styles.muted}>Loading categories…</p>}

        {data && categories.length === 0 && (
          <p className={styles.muted}>No categories yet. Add one above if it helps.</p>
        )}

        {categories.length > 0 && (
          <ul className={styles.list}>
            {categories.map((category) => {
              const count = counts?.get(category.id) ?? 0;
              const isEditing = editingId === category.id;
              return (
                <li
                  key={category.id}
                  className={
                    category.status === "archived" ? styles.rowArchived : styles.row
                  }
                >
                  <div className={styles.rowMain}>
                    {isEditing ? (
                      <form
                        className={styles.renameForm}
                        onSubmit={(event) => void handleRename(event, category)}
                      >
                        <Input
                          value={editName}
                          aria-label={`Rename ${category.name}`}
                          autoFocus
                          onChange={(event) => setEditName(event.target.value)}
                        />
                        <IconButton
                          type="submit"
                          label="Save name"
                          size="sm"
                          disabled={busyId === category.id}
                        >
                          <Check size={15} aria-hidden />
                        </IconButton>
                        <IconButton
                          label="Cancel rename"
                          size="sm"
                          onClick={() => setEditingId(null)}
                        >
                          <X size={15} aria-hidden />
                        </IconButton>
                      </form>
                    ) : (
                      <>
                        <span className={styles.name}>{category.name}</span>
                        {category.status === "archived" && (
                          <Badge variant="outline">Archived</Badge>
                        )}
                        <span className={styles.count}>{pluralize(count, "script")}</span>
                      </>
                    )}
                  </div>

                  {!isEditing && (
                    <div className={styles.rowActions}>
                      <IconButton
                        label={`Rename ${category.name}`}
                        size="sm"
                        onClick={() => startRename(category)}
                      >
                        <Pencil size={14} aria-hidden />
                      </IconButton>
                      <IconButton
                        label={
                          category.status === "archived"
                            ? `Restore ${category.name}`
                            : `Archive ${category.name}`
                        }
                        size="sm"
                        disabled={busyId === category.id}
                        onClick={() => void toggleArchive(category)}
                      >
                        {category.status === "archived" ? (
                          <ArchiveRestore size={14} aria-hidden />
                        ) : (
                          <Archive size={14} aria-hidden />
                        )}
                      </IconButton>
                      <IconButton
                        label={`Delete ${category.name}`}
                        size="sm"
                        variant="danger"
                        disabled={busyId === category.id}
                        onClick={() => setDeleteTarget(category)}
                      >
                        <Trash2 size={14} aria-hidden />
                      </IconButton>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this category?"
        description="This permanently removes the category. Its scripts stay and move to No category; recorded history keeps the category name."
        confirmLabel="Delete category"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
        busy={deleting}
        destructive
      />
    </Dialog>
  );
}
