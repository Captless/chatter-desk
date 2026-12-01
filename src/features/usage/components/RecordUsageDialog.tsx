import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, ChevronDown, ChevronRight, Plus, X } from "lucide-react";
import type { Fan, Script } from "../../../lib/db/schema";
import { containsSearch, deriveLabel, normalizeForSearch } from "../../../lib/text";
import { cx } from "../../../lib/cx";
import { userMessage } from "../../../lib/errors";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { Dialog } from "../../../components/ui/Dialog";
import { Field } from "../../../components/ui/Field";
import { Input } from "../../../components/ui/Input";
import { SearchField } from "../../../components/ui/SearchField";
import { Select } from "../../../components/ui/Select";
import { Textarea } from "../../../components/ui/Textarea";
import { useToast } from "../../../components/ui/toast-context";
import { useDiscardConfirm } from "../../../components/ui/useDiscardConfirm";
import { useAllFans } from "../../fans/hooks/useFanData";
import { useActiveScripts, useCategories } from "../../scripts/hooks/useCategoryData";
import { recordUsageForFans } from "../services/usage-service";
import styles from "./RecordUsageDialog.module.css";

type FanSelection = { kind: "existing"; fan: Fan } | { kind: "new"; name: string };

type RecordUsagePreset = {
  script?: Script | null;
  fan?: Fan | null;
};

type RecordUsageDialogProps = {
  preset?: RecordUsagePreset;
  onClose: () => void;
};

export function RecordUsageDialog({ preset, onClose }: RecordUsageDialogProps) {
  const toast = useToast();
  const formId = useId();

  const [fanSelections, setFanSelections] = useState<FanSelection[]>(
    preset?.fan ? [{ kind: "existing", fan: preset.fan }] : [],
  );
  const [script, setScript] = useState<Script | null>(preset?.script ?? null);
  const [mode, setMode] = useState<"script" | "custom">("script");
  const [editText, setEditText] = useState(false);
  const [editedText, setEditedText] = useState("");
  const [customText, setCustomText] = useState("");
  const [customLinked, setCustomLinked] = useState(false);
  const [customScript, setCustomScript] = useState<Script | null>(null);
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [fanError, setFanError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const allFans = useAllFans();
  const activeFans = useMemo(
    () =>
      (allFans ?? [])
        .filter((fan) => fan.status === "active")
        .sort((a, b) =>
          a.displayName.localeCompare(b.displayName, undefined, { sensitivity: "base" }),
        ),
    [allFans],
  );
  const activeScripts = useActiveScripts();

  const initialScriptId = preset?.script?.id ?? null;
  const initialFanKey = preset?.fan ? `existing:${preset.fan.id}` : "";
  const fanKeys = fanSelections.map((selection) =>
    selection.kind === "existing"
      ? `existing:${selection.fan.id}`
      : `new:${selection.name}`,
  );
  const fanSelectionsDirty =
    fanKeys.length !== (preset?.fan ? 1 : 0) || fanKeys[0] !== initialFanKey;
  const dirty =
    Boolean((editText && editedText.trim()) || customText.trim() || note.trim()) ||
    fanSelectionsDirty ||
    (script?.id ?? null) !== initialScriptId ||
    editText ||
    mode !== "script" ||
    (customLinked && customScript !== null);

  const discard = useDiscardConfirm(dirty, onClose);

  const sourceText = script?.text ?? "";
  const previousSourceText = useRef(sourceText);

  useEffect(() => {
    if (editText && mode === "script" && editedText === previousSourceText.current) {
      setEditedText(sourceText);
    }
    previousSourceText.current = sourceText;
  }, [editedText, editText, mode, sourceText]);

  const finalText = mode === "custom" ? customText : editText ? editedText : sourceText;

  function chooseScript(next: Script | null) {
    setScript(next);
    setFormError(null);
  }

  function toggleEditText() {
    setFormError(null);
    if (editText) {
      setEditText(false);
      return;
    }
    setEditedText((current) => (current.trim() ? current : sourceText));
    setEditText(true);
  }

  function switchMode(next: "script" | "custom") {
    setMode(next);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFanError(null);

    if (fanSelections.length === 0) {
      setFanError("Add at least one fan.");
      return;
    }

    if (mode === "script" && !script) {
      setFormError("Choose the script this use came from.");
      return;
    }

    if (mode === "custom" && customLinked && !customScript) {
      setFormError("Choose the script to link, or uncheck the link option.");
      return;
    }

    if (!finalText.trim()) {
      setFormError(
        mode === "custom"
          ? "Enter the custom message that was used."
          : "Enter the exact text that was used.",
      );
      return;
    }

    const usageType = mode === "custom" ? "custom" : editText ? "edited" : "original";

    setSaving(true);
    try {
      const results = await recordUsageForFans({
        fans: fanSelections.map((selection) =>
          selection.kind === "existing"
            ? { kind: "existing", fanId: selection.fan.id }
            : { kind: "new", displayName: selection.name },
        ),
        usageType,
        scriptId:
          mode === "custom"
            ? customLinked && customScript
              ? customScript.id
              : null
            : (script?.id ?? null),
        text: usageType === "original" ? "" : finalText,
        note: note.trim() ? note : null,
      });
      const firstResult = results[0];
      toast.notify(
        results.length === 1 && firstResult
          ? `Usage recorded for ${firstResult.fan.displayName}.`
          : `Usage recorded for ${results.length} fans.`,
        "success",
      );
      onClose();
    } catch (error) {
      setFormError(userMessage(error, "Could not record the usage."));
      setSaving(false);
    }
  }

  return (
    <>
      <Dialog
        open
        onClose={discard.requestClose}
        title="Record usage"
        description="Record after you have sent the message elsewhere. Chatter Desk never sends or copies automatically."
        width="lg"
        dismissible={!saving}
        footer={
          <>
            <Button onClick={discard.requestClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form={formId} variant="primary" loading={saving}>
              <Check size={15} aria-hidden />
              Record as used
            </Button>
          </>
        }
      >
        <form id={formId} className={styles.form} onSubmit={handleSubmit} noValidate>
          <section className={styles.block}>
            <p className={styles.blockLabel}>
              Fan <span className={styles.required}>*</span>
            </p>
            <FanPicker
              fans={activeFans}
              selections={fanSelections}
              onSelectionsChange={(selections) => {
                setFanSelections(selections);
                if (fanError) setFanError(null);
              }}
            />
            {fanError && (
              <p className={styles.error} role="alert">
                {fanError}
              </p>
            )}
          </section>

          {mode === "script" ? (
            <section className={styles.block}>
              <p className={styles.blockLabel}>
                Script <span className={styles.required}>*</span>
              </p>
              <ScriptPicker
                scripts={activeScripts ?? []}
                selected={script}
                onSelect={chooseScript}
                label="Find the script used"
              />
              {script && (
                <div className={styles.messageBlock}>
                  <div className={styles.messageHead}>
                    <span className={styles.blockLabel}>Message</span>
                    <button
                      type="button"
                      className={styles.inlineAction}
                      onClick={toggleEditText}
                    >
                      {editText ? "Use source unchanged" : "Edit before recording"}
                    </button>
                  </div>

                  {editText ? (
                    <Field label="Message used" required>
                      <Textarea
                        value={editedText}
                        rows={5}
                        placeholder="Adjust the text to exactly what you sent…"
                        onChange={(event) => setEditedText(event.target.value)}
                      />
                    </Field>
                  ) : (
                    <div className={styles.sourceBox}>
                      <span className={styles.sourceText}>{sourceText}</span>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                className={styles.modeSwitch}
                onClick={() => switchMode("custom")}
              >
                Record a custom message instead
              </button>
            </section>
          ) : (
            <section className={styles.block}>
              <Field label="Custom message used" required>
                <Textarea
                  value={customText}
                  rows={5}
                  placeholder="The custom message you sent…"
                  onChange={(event) => setCustomText(event.target.value)}
                />
              </Field>

              <label className={styles.checkRow}>
                <input
                  type="checkbox"
                  checked={customLinked}
                  onChange={(event) => {
                    setCustomLinked(event.target.checked);
                    if (!event.target.checked) setCustomScript(null);
                  }}
                />
                Link this message to a script (optional)
              </label>

              {customLinked && (
                <ScriptPicker
                  scripts={activeScripts ?? []}
                  selected={customScript}
                  onSelect={setCustomScript}
                  label="Find the script to link"
                />
              )}

              <button
                type="button"
                className={styles.modeSwitch}
                onClick={() => switchMode("script")}
              >
                Back to a script message
              </button>
            </section>
          )}

          <div>
            <button
              type="button"
              className={styles.disclosure}
              aria-expanded={noteOpen}
              onClick={() => setNoteOpen((open) => !open)}
            >
              {noteOpen ? (
                <ChevronDown size={14} aria-hidden />
              ) : (
                <ChevronRight size={14} aria-hidden />
              )}
              Add a note to this record
            </button>
            {noteOpen && (
              <Field label="Record note" hint="Optional context for later reference.">
                <Input
                  value={note}
                  placeholder="e.g. Sent after a long pause"
                  onChange={(event) => setNote(event.target.value)}
                />
              </Field>
            )}
          </div>

          {formError && (
            <p className={styles.formError} role="alert">
              {formError}
            </p>
          )}
        </form>
      </Dialog>

      <ConfirmDialog
        open={discard.confirming}
        title="Discard this record?"
        description="Nothing has been saved. The usage record will not be created."
        confirmLabel="Discard"
        onConfirm={discard.confirmDiscard}
        onCancel={discard.cancelDiscard}
        destructive
      />
    </>
  );
}

function FanPicker({
  fans,
  selections,
  onSelectionsChange,
}: {
  fans: Fan[];
  selections: FanSelection[];
  onSelectionsChange: (selections: FanSelection[]) => void;
}) {
  const [query, setQuery] = useState("");
  const selectedListRef = useRef<HTMLUListElement>(null);
  const needle = normalizeForSearch(query);
  const selectedFanIds = new Set(
    selections
      .filter((selection) => selection.kind === "existing")
      .map((selection) => selection.fan.id),
  );
  const selectedNames = new Set(
    selections.map((selection) =>
      selection.kind === "existing"
        ? normalizeForSearch(selection.fan.displayName)
        : normalizeForSearch(selection.name),
    ),
  );

  // Keep the newest selection visible when the chip list overflows.
  useEffect(() => {
    const list = selectedListRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [selections.length]);
  const matches = fans.filter(
    (fan) => !selectedFanIds.has(fan.id) && containsSearch(fan.displayName, needle),
  );
  const exactExists = fans.some((fan) => normalizeForSearch(fan.displayName) === needle);
  const exactIsSelected = selectedNames.has(needle);

  function addSelection(selection: FanSelection) {
    onSelectionsChange([...selections, selection]);
    setQuery("");
  }

  function removeSelection(index: number) {
    onSelectionsChange(selections.filter((_, position) => position !== index));
  }

  return (
    <div className={styles.picker}>
      {selections.length > 0 && (
        <ul
          ref={selectedListRef}
          className={styles.selectedList}
          aria-label="Selected fans"
        >
          {selections.map((selection, index) => {
            const name =
              selection.kind === "existing" ? selection.fan.displayName : selection.name;

            return (
              <li
                key={`${selection.kind}-${name}-${index}`}
                className={styles.selectedItem}
              >
                <span className={styles.selectedName}>{name}</span>
                {selection.kind === "new" && <span className={styles.newBadge}>New</span>}
                <button
                  type="button"
                  className={styles.removeButton}
                  aria-label={`Remove ${name}`}
                  onClick={() => removeSelection(index)}
                >
                  <X size={13} aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <SearchField
        label="Find or create a fan"
        placeholder={
          selections.length > 0 ? "Add another fan…" : "Search aliases, or type a new one…"
        }
        value={query}
        onValueChange={setQuery}
      />
      {matches.length > 0 && (
        <ul className={cx(styles.results, styles.scrollableResults)}>
          {matches.map((fan) => (
            <li key={fan.id}>
              <button
                type="button"
                className={styles.resultButton}
                onClick={() => addSelection({ kind: "existing", fan })}
              >
                <span>{fan.displayName}</span>
                <span className={styles.resultHint}>Add</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim() && !exactExists && !selectedNames.has(needle) && (
        <button
          type="button"
          className={styles.createButton}
          onClick={() =>
            addSelection({ kind: "new", name: query.trim().replace(/\s+/g, " ") })
          }
        >
          <Plus size={14} aria-hidden />
          Add “{query.trim().replace(/\s+/g, " ")}”
        </button>
      )}
      {query.trim() && matches.length === 0 && exactExists && (
        <p className={styles.hint}>
          {exactIsSelected
            ? "Already selected."
            : "That alias already exists. Select it above instead."}
        </p>
      )}
      {fans.length === 0 && !query.trim() && (
        <p className={styles.hint}>No active fans yet. Type an alias to create one.</p>
      )}
    </div>
  );
}

function ScriptPicker({
  scripts,
  selected,
  onSelect,
  label,
}: {
  scripts: Script[];
  selected: Script | null;
  onSelect: (script: Script | null) => void;
  label: string;
}) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const categories = useCategories();

  const categoryById = useMemo(
    () => new Map((categories ?? []).map((category) => [category.id, category])),
    [categories],
  );

  if (selected) {
    return (
      <div className={styles.selected}>
        <span className={styles.selectedName}>{deriveLabel(selected.text, 110)}</span>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            onSelect(null);
            setQuery("");
            setCategoryFilter("");
          }}
        >
          Change
        </Button>
      </div>
    );
  }

  // Only categories that actually hold active scripts are worth filtering on.
  const usedCategories = (categories ?? []).filter((category) =>
    scripts.some((script) => script.categoryId === category.id),
  );
  const uncategorizedCount = scripts.filter((script) => script.categoryId === null).length;

  const needle = normalizeForSearch(query);
  const matches = scripts.filter((script) => {
    if (categoryFilter === "none" && script.categoryId !== null) return false;
    if (
      categoryFilter &&
      categoryFilter !== "none" &&
      script.categoryId !== categoryFilter
    ) {
      return false;
    }

    const categoryName = script.categoryId
      ? (categoryById.get(script.categoryId)?.name ?? "")
      : "";

    return (
      containsSearch(script.text, needle) ||
      containsSearch(script.subcategory ?? "", needle) ||
      containsSearch(categoryName, needle) ||
      script.tags.some((tag) => containsSearch(tag, needle))
    );
  });

  return (
    <div className={styles.picker}>
      <SearchField
        label={label}
        placeholder="Search text, tags, subcategory…"
        value={query}
        onValueChange={setQuery}
      />
      {(usedCategories.length > 0 || uncategorizedCount > 0) && (
        <Select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
        >
          <option value="">All categories ({scripts.length})</option>
          {usedCategories.map((category) => {
            const count = scripts.filter(
              (script) => script.categoryId === category.id,
            ).length;
            return (
              <option key={category.id} value={category.id}>
                {category.name}
                {category.status === "archived" ? " (archived)" : ""} ({count})
              </option>
            );
          })}
          {uncategorizedCount > 0 && (
            <option value="none">No category ({uncategorizedCount})</option>
          )}
        </Select>
      )}
      {matches.length > 0 && (
        <ul className={cx(styles.results, styles.scrollableResults)}>
          {matches.map((script) => (
            <li key={script.id}>
              <button
                type="button"
                className={styles.resultButton}
                onClick={() => onSelect(script)}
              >
                <span>{deriveLabel(script.text, 100)}</span>
                <span className={styles.resultHint}>
                  {script.categoryId
                    ? (categoryById.get(script.categoryId)?.name ?? "")
                    : "No category"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {scripts.length === 0 && (
        <p className={styles.hint}>No active scripts yet. Add a script first.</p>
      )}
      {scripts.length > 0 && matches.length === 0 && (
        <p className={styles.hint}>No active scripts match that search.</p>
      )}
    </div>
  );
}
