import { useId, useMemo, useState, type FormEvent } from "react";
import { SearchX } from "lucide-react";
import type { Script } from "../../../lib/db/schema";
import { containsSearch, deriveLabel, normalizeForSearch } from "../../../lib/text";
import { userMessage } from "../../../lib/errors";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { Dialog } from "../../../components/ui/Dialog";
import { Field } from "../../../components/ui/Field";
import { Input } from "../../../components/ui/Input";
import { SearchField } from "../../../components/ui/SearchField";
import { useToast } from "../../../components/ui/toast-context";
import { useDiscardConfirm } from "../../../components/ui/useDiscardConfirm";
import { useActiveScripts } from "../../scripts/hooks/useCategoryData";
import { type FlowStepRow } from "../hooks/useFlows";
import { addFlowStep, updateFlowStep } from "../services/flows-service";
import styles from "./FlowStepDialog.module.css";

type FlowStepDialogProps = {
  flowId: string;
  row: FlowStepRow | null;
  onClose: () => void;
};

export function FlowStepDialog({ flowId, row, onClose }: FlowStepDialogProps) {
  const toast = useToast();
  const formId = useId();
  const isEditing = row !== null;
  const activeScripts = useActiveScripts();

  const [script, setScript] = useState<Script | null>(row?.script ?? null);
  const [instruction, setInstruction] = useState(row?.step.instruction ?? "");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const scriptOptions = useMemo(() => {
    const active = activeScripts ?? [];
    if (script && !active.some((candidate) => candidate.id === script.id)) {
      return [script, ...active];
    }
    return active;
  }, [activeScripts, script]);

  const initialScriptId = row?.script?.id ?? "";
  const initialInstruction = row?.step.instruction ?? "";
  const dirty =
    (script?.id ?? "") !== initialScriptId || instruction !== initialInstruction;

  const discard = useDiscardConfirm(dirty, onClose);

  function chooseScript(next: Script | null) {
    setScript(next);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!script) {
      setFormError("Choose the script this step should follow.");
      return;
    }

    const payload = {
      scriptId: script.id,
      instruction: instruction.trim() ? instruction : null,
    };

    setSaving(true);
    try {
      if (row) {
        await updateFlowStep(row.step.id, payload);
        toast.notify("Step updated.", "success");
      } else {
        await addFlowStep(flowId, payload);
        toast.notify("Step added.", "success");
      }
      onClose();
    } catch (error) {
      setFormError(userMessage(error, "Could not save this step."));
      setSaving(false);
    }
  }

  return (
    <>
      <Dialog
        open
        onClose={discard.requestClose}
        title={isEditing ? "Edit step" : "Add step"}
        description="The step follows the current script text. It does not store a copy."
        width="md"
        dismissible={!saving}
        footer={
          <>
            <Button onClick={discard.requestClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form={formId} variant="primary" loading={saving}>
              {isEditing ? "Save step" : "Add step"}
            </Button>
          </>
        }
      >
        <form id={formId} className={styles.form} noValidate onSubmit={handleSubmit}>
          <section className={styles.block}>
            <p className={styles.label}>Script</p>
            <StepScriptPicker
              scripts={scriptOptions}
              selected={script}
              onSelect={chooseScript}
            />
          </section>

          {script && (
            <div className={styles.sourceBox}>
              <span className={styles.sourceLabel}>Selected script text</span>
              <p className={styles.sourceText}>{script.text || "No text."}</p>
            </div>
          )}

          <Field label="Instruction" hint="Optional. What should happen at this step?">
            <Input
              value={instruction}
              placeholder="e.g. Wait for a reply before the next step"
              onChange={(event) => setInstruction(event.target.value)}
            />
          </Field>

          {formError && (
            <p className={styles.formError} role="alert">
              {formError}
            </p>
          )}
        </form>
      </Dialog>

      <ConfirmDialog
        open={discard.confirming}
        title="Discard this step?"
        description="Nothing has been saved."
        confirmLabel="Discard"
        onConfirm={discard.confirmDiscard}
        onCancel={discard.cancelDiscard}
        destructive
      />
    </>
  );
}

function StepScriptPicker({
  scripts,
  selected,
  onSelect,
}: {
  scripts: Script[];
  selected: Script | null;
  onSelect: (script: Script | null) => void;
}) {
  const [query, setQuery] = useState("");
  const needle = normalizeForSearch(query);

  if (selected) {
    return (
      <div className={styles.selected}>
        <span className={styles.selectedText}>{deriveLabel(selected.text, 110)}</span>
        {selected.status === "archived" && <Badge variant="warning">Archived</Badge>}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            onSelect(null);
            setQuery("");
          }}
        >
          Change
        </Button>
      </div>
    );
  }

  const matches = scripts
    .filter(
      (script) =>
        containsSearch(script.text, needle) ||
        script.tags.some((tag) => containsSearch(tag, needle)),
    )
    .slice(0, 6);

  return (
    <div className={styles.picker}>
      <SearchField
        label="Find a script for this step"
        placeholder="Search active scripts…"
        value={query}
        onValueChange={setQuery}
      />
      {matches.length > 0 && (
        <ul className={styles.results}>
          {matches.map((script) => (
            <li key={script.id}>
              <button
                type="button"
                className={styles.resultButton}
                onClick={() => onSelect(script)}
              >
                <span>{deriveLabel(script.text, 100)}</span>
                {script.status === "archived" && <Badge variant="warning">Archived</Badge>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {scripts.length === 0 && (
        <p className={styles.hint}>No active scripts yet. Add a script first.</p>
      )}
      {scripts.length > 0 && matches.length === 0 && (
        <p className={styles.hint}>
          <SearchX size={13} aria-hidden /> No active scripts match that search.
        </p>
      )}
    </div>
  );
}
