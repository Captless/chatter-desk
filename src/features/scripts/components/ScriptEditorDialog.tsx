import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import type { Script } from "../../../lib/db/schema";
import { userMessage } from "../../../lib/errors";
import { cx } from "../../../lib/cx";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { Dialog } from "../../../components/ui/Dialog";
import { Field } from "../../../components/ui/Field";
import fieldStyles from "../../../components/ui/Field.module.css";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { Textarea } from "../../../components/ui/Textarea";
import { useToast } from "../../../components/ui/toast-context";
import { useDiscardConfirm } from "../../../components/ui/useDiscardConfirm";
import { useCategories } from "../hooks/useCategoryData";
import {
  categoryInputSchema,
  formatTags,
  parseTags,
  scriptInputSchema,
  type ScriptInput,
} from "../schemas";
import {
  createCategory,
  createScript,
  updateScript,
} from "../services/scripts-service";
import { EmojiBar } from "./EmojiBar";
import styles from "./ScriptForm.module.css";

export type ScriptSavedResult = {
  scriptId: string;
};

type ScriptEditorDialogProps = {
  /** Present when editing; null when creating a new script. */
  script: Script | null;
  initialText?: string;
  initialCategoryId?: string | null;
  onClose: () => void;
  onSaved?: (result: ScriptSavedResult) => void;
};

export function ScriptEditorDialog({
  script,
  initialText = "",
  initialCategoryId = null,
  onClose,
  onSaved,
}: ScriptEditorDialogProps) {
  const isEditing = script !== null;
  const toast = useToast();
  const formId = useId();
  const textId = useId();
  const textErrorId = `${textId}-error`;
  const textRef = useRef<HTMLTextAreaElement>(null);
  const newCategoryRef = useRef<HTMLInputElement>(null);

  const [initial] = useState(() => ({
    text: script?.text ?? initialText,
    categoryId: script?.categoryId ?? initialCategoryId ?? "",
    subcategory: script?.subcategory ?? "",
    tags: script ? formatTags(script.tags) : "",
  }));

  const [text, setText] = useState(initial.text);
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [subcategory, setSubcategory] = useState(initial.subcategory);
  const [tagsRaw, setTagsRaw] = useState(initial.tags);
  const [moreOpen, setMoreOpen] = useState(Boolean(initial.subcategory || initial.tags));
  const [textError, setTextError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [newCategoryOpen, setNewCategoryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [creatingCategory, setCreatingCategory] = useState(false);

  const categories = useCategories();

  useEffect(() => {
    if (newCategoryOpen) newCategoryRef.current?.focus();
  }, [newCategoryOpen]);

  const dirty =
    text !== initial.text ||
    categoryId !== initial.categoryId ||
    subcategory !== initial.subcategory ||
    tagsRaw !== initial.tags;

  const discard = useDiscardConfirm(dirty, onClose);

  function insertEmoji(emoji: string) {
    const textarea = textRef.current;
    if (!textarea) {
      setText((current) => current + emoji);
      return;
    }

    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? start;
    const next = `${text.slice(0, start)}${emoji}${text.slice(end)}`;

    // Keep the caret stable across React's controlled re-render.
    textarea.value = next;
    setText(next);
    const caret = start + emoji.length;
    textarea.focus();
    textarea.setSelectionRange(caret, caret);
  }

  const categoryOptions = (categories ?? []).filter(
    (category) => category.status === "active" || category.id === script?.categoryId,
  );

  function openNewCategory() {
    setCategoryError(null);
    setNewCategoryName("");
    setNewCategoryOpen(true);
  }

  function closeNewCategory() {
    if (creatingCategory) return;
    setCategoryError(null);
    setNewCategoryName("");
    setNewCategoryOpen(false);
  }

  async function handleCreateCategory() {
    setCategoryError(null);

    const parsed = categoryInputSchema.safeParse({ name: newCategoryName });
    if (!parsed.success) {
      setCategoryError(parsed.error.issues[0]?.message ?? "Check the category name.");
      return;
    }

    setCreatingCategory(true);
    try {
      const created = await createCategory(parsed.data);
      setCategoryId(created.id);
      setNewCategoryName("");
      setNewCategoryOpen(false);
      toast.notify("Category added.", "success");
    } catch (error) {
      setCategoryError(userMessage(error, "Could not add the category."));
    } finally {
      setCreatingCategory(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTextError(null);
    setFormError(null);

    const parsed = scriptInputSchema.safeParse({
      text,
      categoryId: categoryId || null,
      subcategory: subcategory.trim() || null,
      tags: parseTags(tagsRaw),
    });

    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      if (issue?.path[0] === "text") setTextError(issue.message);
      else setFormError(issue?.message ?? "Check the form and try again.");
      return;
    }

    const input: ScriptInput = parsed.data;

    setSaving(true);

    try {
      if (isEditing) {
        await updateScript(script.id, input);
        toast.notify("Script updated.", "success");
        onSaved?.({ scriptId: script.id });
      } else {
        const created = await createScript(input);
        toast.notify("Script added.", "success");
        onSaved?.({ scriptId: created.id });
      }
      onClose();
    } catch (error) {
      setFormError(userMessage(error, "Could not save. Your text is still here."));
      setSaving(false);
    }
  }

  const saveLabel = isEditing ? "Save changes" : "Save script";

  return (
    <>
      <Dialog
        open
        onClose={discard.requestClose}
        title={isEditing ? "Edit script" : "Add script"}
        description={
          isEditing
            ? "Edits apply to future copies. Recorded usage keeps its original text."
            : "Write or paste the message first, then choose where it belongs."
        }
        width="md"
        dismissible={!saving}
        initialFocusRef={textRef}
        footer={
          <>
            {isEditing && (
              <span className={styles.footerNote}>History keeps its snapshots.</span>
            )}
            <Button onClick={discard.requestClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form={formId} variant="primary" loading={saving}>
              {saveLabel}
            </Button>
          </>
        }
      >
        <form id={formId} className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={fieldStyles.field}>
            <div className={fieldStyles.labelRow}>
              <label className={fieldStyles.label} htmlFor={textId}>
                Script text
                <span className={fieldStyles.required} aria-hidden>
                  *
                </span>
              </label>
            </div>
            <div className={cx(styles.textBox, textError && styles.textBoxInvalid)}>
              <Textarea
                id={textId}
                ref={textRef}
                value={text}
                rows={6}
                invalid={Boolean(textError)}
                aria-describedby={textError ? textErrorId : undefined}
                className={styles.textBoxArea}
                placeholder="Paste or write the message…"
                onChange={(event) => {
                  setText(event.target.value);
                  if (textError) setTextError(null);
                }}
              />
              <EmojiBar onInsert={insertEmoji} />
            </div>
            {textError && (
              <p id={textErrorId} className={fieldStyles.error} role="alert">
                {textError}
              </p>
            )}
          </div>

          <Field
            label="Category"
            labelAside={
              <button
                type="button"
                className={styles.disclosure}
                onClick={openNewCategory}
                disabled={newCategoryOpen}
              >
                <Plus size={13} aria-hidden />
                New category
              </button>
            }
          >
            <Select
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
            >
              <option value="">No category</option>
              {categoryOptions.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                  {category.status === "archived" ? " (archived)" : ""}
                </option>
              ))}
            </Select>
          </Field>

          {newCategoryOpen && (
            <div className={styles.newCategoryRow}>
              <Input
                ref={newCategoryRef}
                value={newCategoryName}
                aria-label="New category name"
                placeholder="Category name"
                invalid={Boolean(categoryError)}
                disabled={creatingCategory}
                onChange={(event) => {
                  setNewCategoryName(event.target.value);
                  if (categoryError) setCategoryError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void handleCreateCategory();
                  }
                }}
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={creatingCategory}
                disabled={!newCategoryName.trim()}
                onClick={() => void handleCreateCategory()}
              >
                Create
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={closeNewCategory}
                disabled={creatingCategory}
              >
                Cancel
              </Button>
            </div>
          )}

          {categoryError && (
            <p className={styles.formError} role="alert">
              {categoryError}
            </p>
          )}

          <button
            type="button"
            className={styles.disclosure}
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((open) => !open)}
          >
            {moreOpen ? (
              <ChevronDown size={14} aria-hidden />
            ) : (
              <ChevronRight size={14} aria-hidden />
            )}
            {moreOpen ? "Hide options" : "More options"}
          </button>

          {moreOpen && (
            <div className={styles.moreOptions}>
              <Field
                label="Subcategory"
                hint="Optional. A short grouping inside the category."
              >
                <Input
                  value={subcategory}
                  placeholder="Optional"
                  onChange={(event) => setSubcategory(event.target.value)}
                />
              </Field>
              <Field
                label="Tags"
                hint="Comma-separated. Example: warm, short, returning fan"
              >
                <Input
                  value={tagsRaw}
                  placeholder="warm, short, returning fan"
                  onChange={(event) => setTagsRaw(event.target.value)}
                />
              </Field>
            </div>
          )}

          {formError && (
            <p className={styles.formError} role="alert">
              {formError}
            </p>
          )}
        </form>
      </Dialog>

      <ConfirmDialog
        open={discard.confirming}
        title="Discard changes?"
        description="The text in this form has not been saved."
        confirmLabel="Discard"
        onConfirm={discard.confirmDiscard}
        onCancel={discard.cancelDiscard}
        destructive
      />
    </>
  );
}
