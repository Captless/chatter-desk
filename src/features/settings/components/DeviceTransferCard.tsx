import { useState } from "react";
import { ArrowDownToLine, ArrowLeftRight, Send } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { FormError } from "../../../components/ui/FormError";
import { useToast } from "../../../components/ui/toast-context";
import { userMessage } from "../../../lib/errors";
import pageStyles from "../pages/SettingsPage.module.css";
import {
  downloadBackup,
  exportBackup,
  importBackup,
} from "../services/backup-service";
import {
  deleteTransfer,
  isTransferConfigured,
  type ReceivedTransfer,
} from "../services/transfer-service";
import styles from "./DeviceTransfer.module.css";
import { TransferReceiveDialog } from "./TransferReceiveDialog";
import { TransferSendDialog } from "./TransferSendDialog";

type DeviceTransferCardProps = {
  currentTotal: number | null;
};

type PendingTransfer = ReceivedTransfer & { code: string };

export function DeviceTransferCard({ currentTotal }: DeviceTransferCardProps) {
  const toast = useToast();
  const configured = isTransferConfigured();
  const [sendOpen, setSendOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [pending, setPending] = useState<PendingTransfer | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  async function handleReplace() {
    if (!pending || importing) return;
    setImporting(true);
    setImportError(null);

    try {
      const current = await exportBackup();
      downloadBackup(current);
      await importBackup(pending.backup);
      try {
        await deleteTransfer(pending.code);
      } catch {
        // The code expires on its own if deletion fails.
      }
      toast.notify("Library transferred. Your data was replaced.", "success");
      setPending(null);
    } catch (caught) {
      setImportError(userMessage(caught, "Could not replace your data."));
    } finally {
      setImporting(false);
    }
  }

  return (
    <>
      <section className={pageStyles.card} aria-labelledby="transfer-heading">
        <div className={pageStyles.cardIcon} aria-hidden>
          <ArrowLeftRight size={18} />
        </div>
        <div className={pageStyles.cardBody}>
          <h2 id="transfer-heading" className={pageStyles.cardTitle}>
            Device transfer
          </h2>
          <p className={pageStyles.cardText}>
            Move your whole library to another device with a short code. The
            receiving device replaces its local data after you confirm.
          </p>
          <div className={styles.actions}>
            <Button
              variant="primary"
              onClick={() => setSendOpen(true)}
              disabled={!configured}
            >
              <Send size={14} aria-hidden />
              Create transfer code
            </Button>
            <Button onClick={() => setReceiveOpen(true)} disabled={!configured}>
              <ArrowDownToLine size={14} aria-hidden />
              Enter code
            </Button>
          </div>
          {!configured && (
            <p className={styles.meta}>
              Transfer service is not configured for this deployment.
            </p>
          )}
        </div>
      </section>

      <TransferSendDialog
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        currentTotal={currentTotal}
      />

      <TransferReceiveDialog
        open={receiveOpen}
        onClose={() => setReceiveOpen(false)}
        onReady={(transfer) => {
          setImportError(null);
          setPending(transfer);
        }}
      />

      <ConfirmDialog
        open={pending !== null}
        title="Replace this device’s data?"
        description="This clears your current library and restores the transferred copy. A backup of the current data is downloaded first."
        confirmLabel="Replace my data"
        destructive
        busy={importing}
        onConfirm={() => void handleReplace()}
        onCancel={() => {
          if (importing) return;
          setPending(null);
          setImportError(null);
        }}
      >
        {pending && (
          <p className={styles.summary}>
            Incoming: {pending.recordCount.toLocaleString()} records, exported{" "}
            {new Date(pending.backup.exportedAt).toLocaleString()}. This device:{" "}
            {currentTotal === null
              ? "unknown records"
              : `${currentTotal.toLocaleString()} records`}
            .
          </p>
        )}
        {importError && <FormError>{importError}</FormError>}
      </ConfirmDialog>
    </>
  );
}
