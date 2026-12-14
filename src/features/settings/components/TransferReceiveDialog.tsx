import { useId, useState, type FormEvent } from "react";
import { ArrowRight, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import { Field } from "../../../components/ui/Field";
import { Input } from "../../../components/ui/Input";
import { userMessage } from "../../../lib/errors";
import { normalizeTransferCode } from "../services/transfer-crypto";
import { fetchTransfer, type ReceivedTransfer } from "../services/transfer-service";

type TransferReceiveDialogProps = {
  open: boolean;
  onClose: () => void;
  onReady: (transfer: ReceivedTransfer & { code: string }) => void;
};

export function TransferReceiveDialog({
  open,
  onClose,
  onReady,
}: TransferReceiveDialogProps) {
  const formId = useId();
  const [codeInput, setCodeInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function handleClose() {
    setCodeInput("");
    setError(null);
    setBusy(false);
    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const code = normalizeTransferCode(codeInput);
    if (!code) {
      setError("Enter the 8-character transfer code.");
      return;
    }

    setBusy(true);
    try {
      const transfer = await fetchTransfer(code);
      onReady({ ...transfer, code });
      handleClose();
    } catch (caught) {
      setError(userMessage(caught, "Could not fetch that transfer."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="Receive this library"
      description="Enter the code from the other device. Your current data will be replaced after you confirm."
      width="sm"
      dismissible={!busy}
      footer={
        <>
          <Button onClick={handleClose} disabled={busy}>
            <X size={14} aria-hidden />
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            loading={busy}
          >
            <ArrowRight size={14} aria-hidden />
            Continue
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(event) => void handleSubmit(event)} noValidate>
        <Field
          label="Transfer code"
          hint="8 characters, for example ABCD-EFGH."
          error={error ?? undefined}
          required
        >
          <Input
            value={codeInput}
            onChange={(event) => setCodeInput(formatCodeInput(event.target.value))}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="characters"
            inputMode="text"
            maxLength={9}
            placeholder="ABCD-EFGH…"
            invalid={Boolean(error)}
          />
        </Field>
      </form>
    </Dialog>
  );
}

function formatCodeInput(value: string): string {
  const cleaned = value
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .slice(0, 8);
  return cleaned.length > 4 ? `${cleaned.slice(0, 4)}-${cleaned.slice(4)}` : cleaned;
}
