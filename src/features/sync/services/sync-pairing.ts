import { db } from "../../../lib/db/database";
import { nowIso } from "../../../lib/dates";
import { AppError } from "../../../lib/errors";
import {
  backupRowCount,
  exportBackup,
  importBackup,
  parseBackup,
} from "../../settings/services/backup-service";
import {
  createRoomId,
  createSecret,
  decryptPairing,
  encryptPairing,
  generateSyncCode,
  hashSyncCode,
} from "./sync-crypto";
import { getSyncSession, initializeShadow } from "./sync-engine";
import {
  createPairingRecord,
  deletePairingRecord,
  fetchPairingRecord,
  getRoomHead,
  initRoom,
} from "./sync-service";
import type { PairingPayload, SyncSession } from "./sync-types";

export type ReceivedPairing = {
  payload: PairingPayload;
  codeHash: string;
  expiresAt: string;
  recordCount: number;
  exportedAt: string;
};

export async function createPairingCode(): Promise<{
  code: string;
  expiresAt: string;
}> {
  let session = await getSyncSession();
  let headSeq: number;

  if (!session?.enabled) {
    const roomId = createRoomId();
    const roomKey = createSecret();
    const authToken = createSecret();
    const deviceId = `dev_${crypto.randomUUID()}`;
    const initialized = await initRoom(roomId, authToken);
    headSeq = initialized.headSeq;

    session = {
      id: "default",
      deviceId,
      roomId,
      roomKey,
      authToken,
      cursor: headSeq,
      enabled: true,
      pairedAt: nowIso(),
      lastSyncAt: null,
    } satisfies SyncSession;

    await db.syncState.put(session);
    await initializeShadow(deviceId);
  } else {
    headSeq = (await getRoomHead(session.roomId, session.authToken)).headSeq;
  }

  const backup = await exportBackup();
  const code = generateSyncCode();
  const encrypted = await encryptPairing(
    {
      roomId: session.roomId,
      roomKey: session.roomKey,
      authToken: session.authToken,
      headSeq,
      backup,
    },
    code,
  );
  const codeHash = await hashSyncCode(code);
  const { expiresAt } = await createPairingRecord(
    codeHash,
    encrypted,
    backupRowCount(backup),
    backup.exportedAt,
  );

  return { code, expiresAt };
}

export async function receivePairing(code: string): Promise<ReceivedPairing> {
  const codeHash = await hashSyncCode(code);
  const record = await fetchPairingRecord(codeHash);
  const payload = await decryptPairing(record, code);

  if (
    typeof payload.roomId !== "string" ||
    !/^[a-f0-9]{32}$/.test(payload.roomId) ||
    typeof payload.roomKey !== "string" ||
    typeof payload.authToken !== "string" ||
    typeof payload.headSeq !== "number" ||
    !Number.isInteger(payload.headSeq) ||
    payload.headSeq < 0
  ) {
    throw new AppError("That sync code points to an invalid room.");
  }

  const backup = parseBackup(JSON.stringify(payload.backup));
  return {
    payload: { ...payload, backup },
    codeHash,
    expiresAt: record.expiresAt,
    recordCount: record.recordCount,
    exportedAt: record.exportedAt,
  };
}

export async function completePairing(received: ReceivedPairing): Promise<void> {
  const existing = await getSyncSession();
  const deviceId = existing?.deviceId ?? `dev_${crypto.randomUUID()}`;
  const { payload, codeHash } = received;

  await importBackup(payload.backup);

  await db.transaction("rw", db.syncState, db.syncShadow, db.syncOps, async () => {
    await db.syncShadow.clear();
    await db.syncOps.clear();
    await db.syncState.put({
      id: "default",
      deviceId,
      roomId: payload.roomId,
      roomKey: payload.roomKey,
      authToken: payload.authToken,
      cursor: payload.headSeq,
      enabled: true,
      pairedAt: nowIso(),
      lastSyncAt: null,
    });
  });

  await initializeShadow(deviceId);
  await deletePairingRecord(codeHash).catch(() => undefined);
}
