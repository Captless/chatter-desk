import { db } from "../../../lib/db/database";
import { AppError } from "../../../lib/errors";
import { nowIso } from "../../../lib/dates";
import { runStorage } from "../../../lib/storage";

export const BACKUP_FORMAT = "chatter-desk-backup";
export const BACKUP_VERSION = 2;

export const BACKUP_TABLES = [
  "scripts",
  "categories",
  "fans",
  "usageEvents",
  "scriptFanUses",
  "flows",
  "flowSteps",
  "emojiPins",
] as const;

export type BackupTable = (typeof BACKUP_TABLES)[number];
export type BackupData = Record<BackupTable, Array<Record<string, unknown>>>;

export type BackupFile = {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  data: BackupData;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function countAllTables(): Promise<Record<BackupTable, number>> {
  const counts = await Promise.all(
    BACKUP_TABLES.map((table) => db.table(table).count()),
  );
  return Object.fromEntries(
    BACKUP_TABLES.map((table, index) => [table, counts[index] ?? 0]),
  ) as Record<BackupTable, number>;
}

export async function exportBackup(): Promise<BackupFile> {
  return runStorage(async () => {
    const data = await db.transaction("r", db.tables, async () => {
      const result = {} as BackupData;
      for (const table of BACKUP_TABLES) {
        result[table] = (await db.table(table).toArray()) as Array<Record<string, unknown>>;
      }
      return result;
    });

    return {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: nowIso(),
      data,
    };
  }, "Could not export your data. Browser storage may be unavailable.");
}

export function parseBackup(text: string): BackupFile {
  let value: unknown;
  try {
    value = JSON.parse(text) as unknown;
  } catch {
    throw new AppError("That file is not valid JSON.");
  }

  const version = isRecord(value) ? value.version : null;
  if (
    !isRecord(value) ||
    value.format !== BACKUP_FORMAT ||
    (version !== 1 && version !== BACKUP_VERSION) ||
    !isRecord(value.data) ||
    typeof value.exportedAt !== "string"
  ) {
    throw new AppError("That is not a supported Chatter Desk backup file.");
  }

  const data = { ...(value.data as Record<string, unknown>) };
  if (version === 1 && !("scriptFanUses" in data)) data.scriptFanUses = [];

  for (const table of BACKUP_TABLES) {
    const rows = data[table];
    if (
      !Array.isArray(rows) ||
      !rows.every((row) => isRecord(row) && typeof row.id === "string" && row.id.length > 0)
    ) {
      throw new AppError("That backup is incomplete or damaged.");
    }
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: value.exportedAt,
    data: data as BackupData,
  };
}

export async function importBackup(backup: BackupFile): Promise<void> {
  await runStorage(async () => {
    await db.transaction("rw", db.tables, async () => {
      for (const table of BACKUP_TABLES) {
        await db.table(table).clear();
      }
      for (const table of BACKUP_TABLES) {
        const rows =
          table === "scripts"
            ? backup.data[table].map((row) => {
                const script = { ...row };
                delete script.subcategory;
                return script;
              })
            : backup.data[table];
        await db.table(table).bulkPut(rows);
      }
    });
  }, "Could not import the backup. Your current data was not changed.");
}

export function backupRowCount(backup: BackupFile): number {
  return BACKUP_TABLES.reduce((total, table) => total + backup.data[table].length, 0);
}

export function downloadBackup(backup: BackupFile): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `chatter-desk-backup-${backup.exportedAt.slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
