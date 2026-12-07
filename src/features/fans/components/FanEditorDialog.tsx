import { useId, useRef, useState, type FormEvent } from "react";
import { Check, X } from "lucide-react";
import type { Fan } from "../../../lib/db/schema";
import { normalizeForSearch } from "../../../lib/text";
import { userMessage } from "../../../lib/errors";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { Dialog } from "../../../components/ui/Dialog";
import { Field } from "../../../components/ui/Field";
import { Input } from "../../../components/ui/Input";
import { Textarea } from "../../../components/ui/Textarea";
import { useToast } from "../../../components/ui/toast-context";
import { useDiscardConfirm } from "../../../components/ui/useDiscardConfirm";
import { useAllFans } from "../hooks/useFanData";
import { fanInputSchema } from "../schemas";
import { createFan, updateFan } from "../services/fans-service";
import formStyles from "./FanForm.module.css";

type FanEditorDialogProps = {
  fan: Fan | null;
  onClose: () => void;
  onSaved?: (fanId: string) => void;
};

export function FanEditorDialog({ fan, onClose, onSaved }: FanEditorDialogProps) {
  const isEditing = fan !== null;
  const toast = useToast();
  const formId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const fans = useAllFans();

  const [displayName, setDisplayName] = useState(fan?.displayName ?? "");
  const [note, setNote] = useState(fan?.note ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateOf, setDuplicateOf] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dirty = displayName !== (fan?.displayName ?? "") || note !== (fan?.note ?? "");
  const discard = useDiscardConfirm(dirty, onClose);

  async function persist(force: boolean) {
    setNameError(null);
    setFormError(null);

    const parsed = fanInputSchema.safeParse({
      displayName,
      note: note.trim() ? note : null,
    });

    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      if (issue?.path[0] === "displayName") setNameError(issue.message);
      else setFormError(issue?.message ?? "Check the form and try again.");
      return;
    }

    if (!force) {
      const duplicate = (fans ?? []).find(
        (candidate) =>
          candidate.id !== fan?.id &&
          normalizeForSearch(candidate.displayName) ===
            normalizeForSearch(parsed.data.displayName),
      );
      if (duplicate) {
        setDuplicateOf(duplicate.displayName);
        return;
      }
    }

    setSaving(true);
    try {
      if (isEditing) {
        await updateFan(fan.id, parsed.data);
        toast.notify("Fan updated.", "success");
        onSaved?.(fan.id);
      } else {
        const created = await createFan(parsed.data);
        toast.notify("Fan added.", "success");
        onSaved?.(created.id);
      }
      onClose();
    } catch (error) {
      setFormError(userMessage(error, "Could not save the fan record."));
      setSaving(false);
    }
  }

  return (
    <>
      <Dialog
        open
        onClose={discard.requestClose}
        title={isEditing ? "Edit fan" : "Add fan"}
        description="Use a nickname or internal identifier. A legal name is not needed."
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
              {isEditing ? "Save changes" : "Add fan"}
            </Button>
          </>
        }
      >
        <form
          id={formId}
          className={formStyles.form}
          noValidate
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            void persist(false);
          }}
        >
          <Field label="Fan alias" required error={nameError ?? undefined}>
            <Input
              ref={nameRef}
              value={displayName}
              autoComplete="off"
              placeholder="e.g. NightOwl_88"
              onChange={(event) => {
                setDisplayName(event.target.value);
                if (nameError) setNameError(null);
              }}
            />
          </Field>

          <Field label="Note" hint="Optional. Avoid private or sensitive details.">
            <Textarea
              value={note}
              rows={3}
              placeholder="Anything useful to remember…"
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>

          {formError && (
            <p className={formStyles.formError} role="alert">
              {formError}
            </p>
          )}
        </form>
      </Dialog>

      <ConfirmDialog
        open={duplicateOf !== null}
        title="A similar fan already exists"
        description={
          duplicateOf
            ? `"${duplicateOf}" is already in the list. Create a separate record? Records are never merged automatically.`
            : ""
        }
        confirmLabel="Create anyway"
        onConfirm={() => {
          setDuplicateOf(null);
          void persist(true);
        }}
        onCancel={() => setDuplicateOf(null)}
        busy={saving}
      />

      <ConfirmDialog
        open={discard.confirming}
        title="Discard changes?"
        description="This fan form has unsaved changes."
        confirmLabel="Discard"
        onConfirm={discard.confirmDiscard}
        onCancel={discard.cancelDiscard}
        destructive
      />
    </>
  );
}
