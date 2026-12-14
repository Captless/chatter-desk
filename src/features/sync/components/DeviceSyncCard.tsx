import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowDownToLine,
  Link2Off,
  RefreshCw,
  Smartphone,
} from "lucide-react";
import { formatDateTime } from "../../../lib/dates";
import { userMessage } from "../../../lib/errors";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { FormError } from "../../../components/ui/FormError";
import { useToast } from "../../../components/ui/toast-context";
import { downloadBackup, exportBackup } from "../../settings/services/backup-service";
import pageStyles from "../../settings/pages/SettingsPage.module.css";
import {
  disconnectSync,
  getSyncSession,
  syncNow,
} from "../services/sync-engine";
import {
  completePairing,
  type ReceivedPairing,
} from "../services/sync-pairing";
import { isSyncConfigured } from "../services/sync-service";
import styles from "./DeviceSync.module.css";
import { SyncReceiveDialog } from "./SyncReceiveDialog";
import { SyncSendDialog } from "./SyncSendDialog";

export function DeviceSyncCard() {
  const toast = useToast();
  const session = useLiveQuery(() => getSyncSession(), []);
  const configured = isSyncConfigured();
  const enabled = session?.enabled ?? false;

  const [sendOpen, setSendOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [pending, setPending] = useState<ReceivedPairing | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [disconnectOpen, setDisconnectOpen] = useState(false);

  async function handleSyncNow() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await syncNow();
      toast.notify(
        result.pushed + result.pulled > 0
          ? `Synced ${result.pushed + result.pulled} change${result.pushed + result.pulled === 1 ? "" : "s"}.`
          : "Everything is up to date.",
        "success",
      );
    } catch (caught) {
      setError(userMessage(caught, "Could not sync changes."));
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin() {
    if (!pending || busy) return;
    setBusy(true);
    setError(null);
    try {
      const current = await exportBackup();
      downloadBackup(current);
      await completePairing(pending);
      setPending(null);
      toast.notify("Device paired. Auto sync is on.", "success");
      await syncNow();
    } catch (caught) {
      setError(userMessage(caught, "Could not join that sync room."));
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnect() {
    setBusy(true);
    setError(null);
    try {
      await disconnectSync();
      setDisconnectOpen(false);
      toast.notify("Sync disconnected. Your data stays on this device.", "success");
    } catch (caught) {
      setError(userMessage(caught, "Could not disconnect sync."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className={pageStyles.card} aria-labelledby="sync-heading">
        <div className={pageStyles.cardIcon} aria-hidden>
          <RefreshCw size={18} />
        </div>
        <div className={pageStyles.cardBody}>
          <h2 id="sync-heading" className={pageStyles.cardTitle}>
            Device sync
          </h2>
          <p className={pageStyles.cardText}>
            {enabled
              ? "Auto sync is on. Changes move both ways while the app is open."
              : "Pair two devices once and keep their libraries in step automatically."}
          </p>
          {enabled && (
            <p className={styles.meta}>
              {session?.lastSyncAt
                ? `Last synced ${formatDateTime(session.lastSyncAt)}.`
                : "Waiting for the first sync…"}
            </p>
          )}
          <div className={styles.actions}>
            {enabled ? (
              <>
                <Button
                  variant="primary"
                  onClick={() => void handleSyncNow()}
                  loading={busy}
                  disabled={!configured}
                >
                  <RefreshCw size={14} aria-hidden />
                  Sync now
                </Button>
                <Button onClick={() => setSendOpen(true)} disabled={!configured}>
                  <Smartphone size={14} aria-hidden />
                  Add device
                </Button>
                <Button onClick={() => setDisconnectOpen(true)} disabled={busy}>
                  <Link2Off size={14} aria-hidden />
                  Disconnect
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="primary"
                  onClick={() => setSendOpen(true)}
                  disabled={!configured}
                >
                  <Smartphone size={14} aria-hidden />
                  Create sync code
                </Button>
                <Button onClick={() => setReceiveOpen(true)} disabled={!configured}>
                  <ArrowDownToLine size={14} aria-hidden />
                  Enter code
                </Button>
              </>
            )}
          </div>
          {!configured && (
            <p className={styles.meta}>
              Sync service is not configured for this deployment.
            </p>
          )}
          {error && <FormError>{error}</FormError>}
        </div>
      </section>

      <SyncSendDialog open={sendOpen} onClose={() => setSendOpen(false)} />

      <SyncReceiveDialog
        open={receiveOpen}
        onClose={() => setReceiveOpen(false)}
        onReady={(pairing) => {
          setError(null);
          setPending(pairing);
        }}
      />

      <ConfirmDialog
        open={pending !== null}
        title="Replace this device’s data?"
        description="This device joins the other device’s sync room. Its current library is backed up first, then replaced. Future changes sync both ways."
        confirmLabel="Join and replace"
        destructive
        busy={busy}
        onConfirm={() => void handleJoin()}
        onCancel={() => {
          if (!busy) setPending(null);
        }}
      >
        {pending && (
          <p className={styles.summary}>
            Incoming: {pending.recordCount.toLocaleString()} records, exported{" "}
            {new Date(pending.exportedAt).toLocaleString()}.
          </p>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={disconnectOpen}
        title="Disconnect sync?"
        description="This device stops syncing with the others. Your local data stays here, and you can pair again later."
        confirmLabel="Disconnect"
        busy={busy}
        onConfirm={() => void handleDisconnect()}
        onCancel={() => {
          if (!busy) setDisconnectOpen(false);
        }}
      />
    </>
  );
}
