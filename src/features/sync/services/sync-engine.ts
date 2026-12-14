import type { Table } from "dexie";
import { db } from "../../../lib/db/database";
import { nowIso } from "../../../lib/dates";
import { decryptOp, encryptOp } from "./sync-crypto";
import { pullOps, pushOps } from "./sync-service";
import {
  SYNC_TABLES,
  type SyncOpPayload,
  type SyncOpRecord,
  type SyncSession,
  type SyncShadowRecord,
  type SyncTable,
} from "./sync-types";

const SESSION_ID = "default";
const PUSH_BATCH = 50;

export type SyncResult = {
  pushed: number;
  pulled: number;
};

let running: Promise<SyncResult> | null = null;

export function syncNow(): Promise<SyncResult> {
  if (running) return running;
  running = runSync().finally(() => {
    running = null;
  });
  return running;
}

async function runSync(): Promise<SyncResult> {
  const session = await db.syncState.get(SESSION_ID);
  if (!session?.enabled) return { pushed: 0, pulled: 0 };

  await scanForChanges(session);
  const pushed = await pushPending(session);
  const pulled = await pullChanges(session);

  await db.syncState.update(SESSION_ID, { lastSyncAt: nowIso() });
  return { pushed, pulled };
}

export async function getSyncSession(): Promise<SyncSession | undefined> {
  return db.syncState.get(SESSION_ID);
}

export async function initializeShadow(deviceId: string): Promise<void> {
  await db.transaction("rw", [...SYNC_TABLES.map((table) => db.table(table)), db.syncShadow], async () => {
    await db.syncShadow.clear();
    for (const table of SYNC_TABLES) {
      const rows = (await db.table(table).toArray()) as Array<
        Record<string, unknown> & { id: string }
      >;
      await db.syncShadow.bulkPut(
        rows.map((row) => ({
          id: shadowId(table, row.id),
          table,
          recordId: row.id,
          hash: hashRecord(row),
          timestamp: 0,
          deviceId,
          deleted: false,
        })),
      );
    }
  });
}

export async function disconnectSync(): Promise<void> {
  await db.transaction("rw", db.syncState, db.syncShadow, db.syncOps, async () => {
    await db.syncState.clear();
    await db.syncShadow.clear();
    await db.syncOps.clear();
  });
}

async function scanForChanges(session: SyncSession): Promise<void> {
  for (const table of SYNC_TABLES) {
    await scanTable(table, session);
  }
}

async function scanTable(table: SyncTable, session: SyncSession): Promise<void> {
  await db.transaction(
    "rw",
    db.table(table),
    db.syncShadow,
    db.syncOps,
    async () => {
      const rows = (await db.table(table).toArray()) as Array<
        Record<string, unknown> & { id: string }
      >;
      const shadows = await db.syncShadow.where("table").equals(table).toArray();
      const shadowById = new Map(shadows.map((shadow) => [shadow.recordId, shadow]));
      const seen = new Set<string>();
      const timestamp = Date.now();

      for (const row of rows) {
        seen.add(row.id);
        const hash = hashRecord(row);
        const shadow = shadowById.get(row.id);
        if (shadow && shadow.hash === hash) continue;

        await db.syncOps.add(
          createOp(table, row.id, timestamp, session.deviceId, false, row),
        );
        await db.syncShadow.put({
          id: shadowId(table, row.id),
          table,
          recordId: row.id,
          hash,
          timestamp,
          deviceId: session.deviceId,
          deleted: false,
        });
      }

      for (const shadow of shadows) {
        if (seen.has(shadow.recordId) || shadow.deleted) continue;
        await db.syncOps.add(
          createOp(table, shadow.recordId, timestamp, session.deviceId, true, null),
        );
        await db.syncShadow.put({
          ...shadow,
          hash: "",
          timestamp,
          deviceId: session.deviceId,
          deleted: true,
        });
      }
    },
  );
}

function createOp(
  table: SyncTable,
  recordId: string,
  timestamp: number,
  deviceId: string,
  deleted: boolean,
  record: Record<string, unknown> | null,
): SyncOpRecord {
  return {
    id: `op_${crypto.randomUUID()}`,
    table,
    recordId,
    timestamp,
    deviceId,
    deleted,
    record,
    pending: 1,
    createdAt: nowIso(),
  };
}

async function pushPending(session: SyncSession): Promise<number> {
  const pending = await db.syncOps
    .where("pending")
    .equals(1)
    .limit(PUSH_BATCH)
    .toArray();
  if (pending.length === 0) return 0;

  const encrypted = await Promise.all(
    pending.map(async (op) => ({
      id: op.id,
      payload: await encryptOp(opPayload(op), session.roomKey),
    })),
  );

  await pushOps(session.roomId, session.authToken, encrypted);
  await db.transaction("rw", db.syncOps, async () => {
    for (const op of pending) {
      await db.syncOps.update(op.id, { pending: 0 });
    }
  });
  return pending.length;
}

async function pullChanges(session: SyncSession): Promise<number> {
  let cursor = session.cursor;
  let pulled = 0;

  for (;;) {
    const result = await pullOps(session.roomId, session.authToken, cursor);
    for (const remote of result.ops) {
      const known = await db.syncOps.get(remote.id);
      if (!known) {
        await applyRemote(remote.payload, session);
        pulled += 1;
      }
      cursor = remote.seq;
    }

    await db.syncState.update(SESSION_ID, { cursor });
    if (!result.hasMore || result.ops.length === 0) break;
  }

  return pulled;
}

async function applyRemote(payload: string, session: SyncSession): Promise<void> {
  const op = await decryptOp(payload, session.roomKey);
  if (!SYNC_TABLES.includes(op.table)) return;

  const table = db.table(op.table) as Table<Record<string, unknown>, string>;
  const id = shadowId(op.table, op.recordId);

  await db.transaction("rw", table, db.syncShadow, async () => {
    const shadow = await db.syncShadow.get(id);
    if (shadow && !isNewer(op, shadow)) return;

    if (op.deleted) {
      await table.delete(op.recordId);
    } else if (op.record) {
      await table.put(op.record);
    }

    await db.syncShadow.put({
      id,
      table: op.table,
      recordId: op.recordId,
      hash: op.deleted || !op.record ? "" : hashRecord(op.record),
      timestamp: op.timestamp,
      deviceId: op.deviceId,
      deleted: op.deleted,
    });
  });
}

function isNewer(op: SyncOpPayload, shadow: SyncShadowRecord): boolean {
  if (op.timestamp !== shadow.timestamp) return op.timestamp > shadow.timestamp;
  return op.deviceId > shadow.deviceId;
}

function opPayload(op: SyncOpRecord): SyncOpPayload {
  return {
    table: op.table,
    recordId: op.recordId,
    timestamp: op.timestamp,
    deviceId: op.deviceId,
    deleted: op.deleted,
    record: op.record,
  };
}

function shadowId(table: SyncTable, recordId: string): string {
  return `${table}:${recordId}`;
}

function hashRecord(value: unknown): string {
  return cyrb53(stableStringify(value)).toString(16).padStart(14, "0");
}

function stableStringify(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(",")}}`;
}

function cyrb53(value: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
