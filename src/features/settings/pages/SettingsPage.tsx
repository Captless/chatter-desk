import { useRef, useState, type ChangeEvent } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Download, HardDrive, Upload } from "lucide-react";
import packageJson from "../../../../package.json";
import { userMessage } from "../../../lib/errors";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { PageHeader } from "../../../components/layout/PageHeader";
import { useToast } from "../../../components/ui/toast-context";
import { DeviceTransferCard } from "../components/DeviceTransferCard";
import {
  BACKUP_TABLES,
  backupRowCount,
  countAllTables,
  downloadBackup,
  exportBackup,
  importBackup,
  parseBackup,
  type BackupFile,
} from "../services/backup-service";
import styles from "./SettingsPage.module.css";

export function SettingsPage() {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"export" | "import" | null>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const counts = useLiveQuery(() => countAllTables(), []);

  const currentTotal = counts
    ? BACKUP_TABLES.reduce((total, table) => total + (counts[table] ?? 0), 0)
    : null;

  async function handleExport() {
    setError(null);
    setBusy("export");
    try {
      const backup = await exportBackup();
      downloadBackup(backup);
      toast.notify("Backup downloaded.", "success");
    } catch (caught) {
      setError(userMessage(caught, "Could not export your data."));
    } finally {
      setBusy(null);
    }
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    setError(null);
    setPending(null);
    const file = event.target.files?.[0] ?? null;
    if (!file) return;

    try {
      setPending(parseBackup(await file.text()));
    } catch (caught) {
      setError(userMessage(caught, "Could not read that backup file."));
      event.target.value = "";
    }
  }

  async function handleImport() {
    if (!pending || busy) return;
    setBusy("import");
    setError(null);
    try {
      await importBackup(pending);
      toast.notify("Backup restored. Your library is up to date.", "success");
      setPending(null);
      if (fileRef.current) fileRef.current.value = "";
    } catch (caught) {
      setError(userMessage(caught, "Could not import the backup."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Settings"
        description="Keep a copy of your local library, or move it to another device."
      />

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <section className={styles.card} aria-labelledby="export-heading">
        <div className={styles.cardIcon} aria-hidden>
          <Download size={18} />
        </div>
        <div className={styles.cardBody}>
          <h2 id="export-heading" className={styles.cardTitle}>
            Export data
          </h2>
          <p className={styles.cardText}>
            Download one JSON file with all scripts, categories, fans, usage history, flows,
            and pinned emoji. Store it somewhere safe.
          </p>
          <Button variant="primary" onClick={() => void handleExport()} loading={busy === "export"}>
            <Download size={14} aria-hidden />
            Export backup
          </Button>
        </div>
      </section>

      <section className={styles.card} aria-labelledby="import-heading">
        <div className={styles.cardIcon} aria-hidden>
          <Upload size={18} />
        </div>
        <div className={styles.cardBody}>
          <h2 id="import-heading" className={styles.cardTitle}>
            Import data
          </h2>
          <p className={styles.cardText}>
            Restore a backup from this app. This replaces everything currently in the
            library, so export first if you want to keep the current version.
          </p>
          <input
            ref={fileRef}
            className={styles.fileInput}
            type="file"
            accept="application/json,.json"
            aria-label="Choose a backup file"
            onChange={(event) => void handleFile(event)}
            disabled={busy !== null}
          />
          {pending && (
            <p className={styles.pending}>
              Ready to restore {backupRowCount(pending).toLocaleString()} records exported{" "}
              {new Date(pending.exportedAt).toLocaleString()}.
            </p>
          )}
        </div>
      </section>

      <DeviceTransferCard currentTotal={currentTotal} />

      <section className={styles.card} aria-labelledby="storage-heading">
        <div className={styles.cardIcon} aria-hidden>
          <HardDrive size={18} />
        </div>
        <div className={styles.cardBody}>
          <h2 id="storage-heading" className={styles.cardTitle}>
            Local storage
          </h2>
          <p className={styles.cardText}>
            Data lives in this browser. Device transfer briefly uploads an encrypted
            copy until the code is used or expires. Clearing site data, changing browser
            profiles, or moving to another device starts an empty library. Browsers
            cannot silently save files, so exports are manual downloads.
          </p>
          <p className={styles.count}>
            {currentTotal === null
              ? "Counting local records…"
              : `${currentTotal.toLocaleString()} records saved in this browser.`}
          </p>
          <p className={styles.version}>Version {packageJson.version}</p>
        </div>
      </section>

      <ConfirmDialog
        open={pending !== null}
        title="Replace all data?"
        description={`This clears ${
          currentTotal?.toLocaleString() ?? "your current"
        } local records and restores ${
          pending ? backupRowCount(pending).toLocaleString() : "the backup"
        } records from the file. This cannot be undone.`}
        confirmLabel="Restore backup"
        onConfirm={() => void handleImport()}
        onCancel={() => setPending(null)}
        busy={busy === "import"}
        destructive
      />
    </div>
  );
}
