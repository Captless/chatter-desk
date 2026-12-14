import { useEffect, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import { FormError } from "../../../components/ui/FormError";
import { useToast } from "../../../components/ui/toast-context";
import { copyText } from "../../../lib/clipboard";
import { userMessage } from "../../../lib/errors";
import { exportBackup } from "../services/backup-service";
import { formatTransferCode } from "../services/transfer-crypto";
import { createTransfer, deleteTransfer } from "../services/transfer-service";
import styles from "./DeviceTransfer.module.css";

type TransferSendDialogProps = {
  open: boolean;
  onClose: () => void;
  currentTotal: number | null;
};

type Phase = "idle" | "creating" | "code";

export function TransferSendDialog({
  open,
  onClose,
  currentTotal,
}: TransferSendDialogProps) {
  const toast = useToast();
  const [phase, setPhase] = useState<Phase>("idle");
  const [code, setCode] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  const remainingMs = expiresAt
    ? Math.max(0, new Date(expiresAt).getTime() - now)
    : 0;
  const expired = expiresAt !== null && remainingMs === 0;

  async function handleCreate() {
    setError(null);
    setPhase("creating");
    try {
      const backup = await exportBackup();
      const transfer = await createTransfer(backup);
      setCode(transfer.code);
      setExpiresAt(transfer.expiresAt);
      setNow(Date.now());
      setPhase("code");
    } catch (caught) {
      setError(userMessage(caught, "Could not create a transfer code."));
      setPhase("idle");
    }
  }

  async function handleClose() {
    if (phase === "creating") return;
    if (code) {
      try {
        await deleteTransfer(code);
      } catch {
        // The code expires on its own if deletion fails.
      }
    }
    setPhase("idle");
    setCode(null);
    setExpiresAt(null);
    setError(null);
    onClose();
  }

  async function handleCopy() {
    if (!code) return;
    try {
      await copyText(formatTransferCode(code));
      toast.notify("Transfer code copied.", "success");
    } catch {
      toast.notify("Could not copy the code.", "error");
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => void handleClose()}
      title={phase === "code" ? "Transfer code" : "Send this library"}
      description={
        phase === "code"
          ? "Enter this code on the other device, then confirm the replacement there."
          : "Create a one-time code that moves this library to another device."
      }
      width="sm"
      dismissible={phase !== "creating"}
      footer={
        phase === "code" ? (
          <>
            <Button onClick={() => void handleClose()}>
              <X size={14} aria-hidden />
              Cancel transfer
            </Button>
            <Button variant="primary" onClick={() => void handleCopy()} disabled={expired}>
              <Copy size={14} aria-hidden />
              Copy code
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => void handleClose()} disabled={phase === "creating"}>
              <X size={14} aria-hidden />
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => void handleCreate()}
              loading={phase === "creating"}
            >
              <Check size={14} aria-hidden />
              Create code
            </Button>
          </>
        )
      }
    >
      {phase === "idle" && (
        <p className={styles.summary}>
          {currentTotal === null
            ? "Your whole local library will be encrypted and uploaded."
            : `${currentTotal.toLocaleString()} local records will be encrypted and uploaded.`}
        </p>
      )}

      {phase === "creating" && (
        <p className={styles.summary} role="status">
          Encrypting and uploading your library…
        </p>
      )}

      {phase === "code" && code && (
        <>
          <div className={styles.codeRow}>
            <p className={styles.code} aria-live="polite">
              {formatTransferCode(code)}
            </p>
          </div>
          <p className={styles.meta} aria-live="polite">
            {expired
              ? "This code expired. Create a new one."
              : `Expires in ${formatRemaining(remainingMs)}.`}
          </p>
          <p className={styles.warning}>
            Anyone with this code can download this library. It works once and is
            deleted after the other device receives it.
          </p>
        </>
      )}

      {error && <FormError>{error}</FormError>}
    </Dialog>
  );
}

function formatRemaining(milliseconds: number): string {
  const totalSeconds = Math.ceil(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
