import { useId, useRef, useState, type FormEvent } from "react";
import { Check, X } from "lucide-react";
import type { SalesFlow } from "../../../lib/db/schema";
import { userMessage } from "../../../lib/errors";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { Dialog } from "../../../components/ui/Dialog";
import { Field } from "../../../components/ui/Field";
import { Input } from "../../../components/ui/Input";
import { Textarea } from "../../../components/ui/Textarea";
import { useToast } from "../../../components/ui/toast-context";
import { useDiscardConfirm } from "../../../components/ui/useDiscardConfirm";
import { flowInputSchema } from "../schemas";
import { createFlow, updateFlow } from "../services/flows-service";
import styles from "./FlowForm.module.css";

type FlowEditorDialogProps = {
  flow: SalesFlow | null;
  onClose: () => void;
  onSaved?: (flowId: string) => void;
};

export function FlowEditorDialog({ flow, onClose, onSaved }: FlowEditorDialogProps) {
  const isEditing = flow !== null;
  const toast = useToast();
  const formId = useId();
  const nameRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(flow?.name ?? "");
  const [description, setDescription] = useState(flow?.description ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dirty = name !== (flow?.name ?? "") || description !== (flow?.description ?? "");
  const discard = useDiscardConfirm(dirty, onClose);

  async function persist() {
    setNameError(null);
    setFormError(null);

    const parsed = flowInputSchema.safeParse({
      name,
      description: description.trim() ? description : null,
    });

    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      if (issue?.path[0] === "name") setNameError(issue.message);
      else setFormError(issue?.message ?? "Check the form and try again.");
      return;
    }

    setSaving(true);
    try {
      if (isEditing) {
        await updateFlow(flow.id, parsed.data);
        toast.notify("Sales flow updated.", "success");
        onSaved?.(flow.id);
      } else {
        const created = await createFlow(parsed.data);
        toast.notify("Sales flow created.", "success");
        onSaved?.(created.id);
      }
      onClose();
    } catch (error) {
      setFormError(userMessage(error, "Could not save the sales flow."));
      setSaving(false);
    }
  }

  return (
    <>
      <Dialog
        open
        onClose={discard.requestClose}
        title={isEditing ? "Edit sales flow" : "New sales flow"}
        description="A flow is a manual guide. Steps point at scripts and never copy their text."
        width="sm"
        dismissible={!saving}
        initialFocusRef={nameRef}
        footer={
          <>
            <Button onClick={discard.requestClose} disabled={saving}>
              <X size={14} aria-hidden />
              Cancel
            </Button>
            <Button type="submit" form={formId} variant="primary" loading={saving}>
              <Check size={14} aria-hidden />
              {isEditing ? "Save changes" : "Create flow"}
            </Button>
          </>
        }
      >
        <form
          id={formId}
          className={styles.form}
          noValidate
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            void persist();
          }}
        >
          <Field label="Flow name" required error={nameError ?? undefined}>
            <Input
              ref={nameRef}
              value={name}
              autoComplete="off"
              placeholder="e.g. New subscriber reset"
              onChange={(event) => {
                setName(event.target.value);
                if (nameError) setNameError(null);
              }}
            />
          </Field>

          <Field label="Description" hint="Optional. When would you use this sequence?">
            <Textarea
              value={description}
              rows={3}
              placeholder="A short note about the intent…"
              onChange={(event) => setDescription(event.target.value)}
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
        title="Discard changes?"
        description="This flow form has unsaved changes."
        confirmLabel="Discard"
        onConfirm={discard.confirmDiscard}
        onCancel={discard.cancelDiscard}
        destructive
      />
    </>
  );
}
