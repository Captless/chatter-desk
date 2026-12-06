import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, Plus, X } from "lucide-react";
import type { Fan, Script } from "../../../lib/db/schema";
import { containsSearch, deriveLabel, normalizeForSearch } from "../../../lib/text";
import { cx } from "../../../lib/cx";
import { userMessage } from "../../../lib/errors";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { Dialog } from "../../../components/ui/Dialog";
import { SearchField } from "../../../components/ui/SearchField";
import { Select } from "../../../components/ui/Select";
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
    fanSelectionsDirty || (script?.id ?? null) !== initialScriptId;

  const discard = useDiscardConfirm(dirty, onClose);

  function chooseScript(next: Script | null) {
    setScript(next);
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
    if (!script) {
      setFormError("Choose the script this use came from.");
      return;
    }

    setSaving(true);
    try {
      const results = await recordUsageForFans({
        fans: fanSelections.map((selection) =>
          selection.kind === "existing"
            ? { kind: "existing", fanId: selection.fan.id }
            : { kind: "new", displayName: selection.name },
        ),
        usageType: "original",
        scriptId: script.id,
        text: "",
        note: null,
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
        description="Choose the fan and the script you sent. Chatter Desk never sends or copies automatically."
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
          </section>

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
      containsSearch(categoryName, needle) ||
      script.tags.some((tag) => containsSearch(tag, needle))
    );
  });

  return (
    <div className={styles.picker}>
      <SearchField
        label={label}
        placeholder="Search text, tags, or category…"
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
                <Badge variant="outline">
                  {script.categoryId
                    ? (categoryById.get(script.categoryId)?.name ?? "No category")
                    : "No category"}
                </Badge>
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
