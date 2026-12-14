import { useEffect, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import { FormError } from "../../../components/ui/FormError";
import { useToast } from "../../../components/ui/toast-context";
import { copyText } from "../../../lib/clipboard";
import { userMessage } from "../../../lib/errors";
import { formatSyncCode } from "../services/sync-crypto";
import { createPairingCode } from "../services/sync-pairing";
import styles from "./DeviceSync.module.css";

type SyncSendDialogProps = {
  open: boolean;
  onClose: () => void;
};

type Phase = "idle" | "creating" | "code";

export function SyncSendDialog({ open, onClose }: SyncSendDialogProps) {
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

  function handleClose() {
    setPhase("idle");
    setCode(null);
    setExpiresAt(null);
    setError(null);
    onClose();
  }

  async function handleCreate() {
    setError(null);
    setPhase("creating");
    try {
      const pairing = await createPairingCode();
      setCode(pairing.code);
      setExpiresAt(pairing.expiresAt);
      setNow(Date.now());
      setPhase("code");
    } catch (caught) {
      setError(userMessage(caught, "Could not create a sync code."));
      setPhase("idle");
    }
  }

  async function handleCopy() {
    if (!code) return;
    try {
      await copyText(formatSyncCode(code));
      toast.notify("Sync code copied.", "success");
    } catch {
      toast.notify("Could not copy the code.", "error");
    }
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title={phase === "code" ? "Sync code" : "Pair this device"}
      description={
        phase === "code"
          ? "Enter this code on the other device. Both devices stay in sync after pairing."
          : "Create a one-time code to add another device to this sync room."
      }
      width="sm"
      dismissible={phase !== "creating"}
      footer={
        phase === "code" ? (
          <>
            <Button onClick={handleClose}>
              <X size={14} aria-hidden />
              Done
            </Button>
            <Button variant="primary" onClick={() => void handleCopy()} disabled={expired}>
              <Copy size={14} aria-hidden />
              Copy code
            </Button>
          </>
        ) : (
          <>
            <Button onClick={handleClose} disabled={phase === "creating"}>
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
          The other device gets a copy of this library first, then changes flow both
          ways automatically while the app is open.
        </p>
      )}

      {phase === "creating" && (
        <p className={styles.summary} role="status">
          Preparing the sync room…
        </p>
      )}

      {phase === "code" && code && (
        <>
          <div className={styles.codeRow}>
            <p className={styles.code} aria-live="polite">
              {formatSyncCode(code)}
            </p>
          </div>
          <p className={styles.meta} aria-live="polite">
            {expired
              ? "This code expired. Create a new one."
              : `Expires in ${formatRemaining(remainingMs)}.`}
          </p>
          <p className={styles.warning}>
            Anyone with this code can join this sync room. Share it only with your
            own device.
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
