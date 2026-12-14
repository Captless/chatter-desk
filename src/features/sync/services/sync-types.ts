import type { BackupFile } from "../../settings/services/backup-service";

/** Must match BACKUP_TABLES in the backup service. */
export const SYNC_TABLES = [
  "scripts",
  "categories",
  "fans",
  "usageEvents",
  "scriptFanUses",
  "flows",
  "flowSteps",
  "emojiPins",
] as const;

export type SyncTable = (typeof SYNC_TABLES)[number];

export type SyncSession = {
  id: "default";
  deviceId: string;
  roomId: string;
  roomKey: string;
  authToken: string;
  cursor: number;
  enabled: boolean;
  pairedAt: string;
  lastSyncAt: string | null;
};

export type SyncShadowRecord = {
  id: string;
  table: SyncTable;
  recordId: string;
  hash: string;
  timestamp: number;
  deviceId: string;
  deleted: boolean;
};

export type SyncOpRecord = {
  id: string;
  table: SyncTable;
  recordId: string;
  timestamp: number;
  deviceId: string;
  deleted: boolean;
  record: Record<string, unknown> | null;
  pending: 0 | 1;
  createdAt: string;
};

export type SyncOpPayload = {
  table: SyncTable;
  recordId: string;
  timestamp: number;
  deviceId: string;
  deleted: boolean;
  record: Record<string, unknown> | null;
};

export type PairingPayload = {
  roomId: string;
  roomKey: string;
  authToken: string;
  headSeq: number;
  backup: BackupFile;
};
