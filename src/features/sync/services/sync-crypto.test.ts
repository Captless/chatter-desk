import { describe, expect, it } from "vitest";
import type { BackupFile } from "../../settings/services/backup-service";
import {
  createSecret,
  decryptOp,
  decryptPairing,
  encryptOp,
  encryptPairing,
  generateSyncCode,
  hashSyncCode,
  normalizeSyncCode,
  SYNC_CODE_ALPHABET,
} from "./sync-crypto";

const backup: BackupFile = {
  format: "chatter-desk-backup",
  version: 2,
  exportedAt: "2026-12-14T10:00:00.000Z",
  data: {
    scripts: [],
    categories: [],
    fans: [],
    usageEvents: [],
    scriptFanUses: [],
    flows: [],
    flowSteps: [],
    emojiPins: [],
  },
};

describe("sync crypto", () => {
  it("generates and normalizes codes", () => {
    const code = generateSyncCode();
    expect(code).toHaveLength(8);
    expect([...code].every((character) => SYNC_CODE_ALPHABET.includes(character))).toBe(
      true,
    );
    expect(normalizeSyncCode("abcd-efgh")).toBe("ABCDEFGH");
    expect(normalizeSyncCode("OIL2-3456")).toBe("01123456");
    expect(normalizeSyncCode("SHORT")).toBeNull();
  });

  it("hashes the normalized code", async () => {
    expect(await hashSyncCode("abcd-efgh")).toBe(await hashSyncCode("ABCD EFGH"));
  });

  it("round-trips pairing data", async () => {
    const payload = {
      roomId: "a".repeat(32),
      roomKey: createSecret(),
      authToken: createSecret(),
      headSeq: 4,
      backup,
    };
    const encrypted = await encryptPairing(payload, "ABCDEFGH");
    await expect(decryptPairing(encrypted, "ABCDEFGH")).resolves.toEqual(payload);
    await expect(decryptPairing(encrypted, "22222222")).rejects.toThrow(
      "That code did not unlock this sync room.",
    );
  });

  it("round-trips operations", async () => {
    const roomKey = createSecret();
    const payload = {
      table: "scripts" as const,
      recordId: "scr_1",
      timestamp: 10,
      deviceId: "dev_1",
      deleted: false,
      record: { id: "scr_1", text: "hello" },
    };
    const encrypted = await encryptOp(payload, roomKey);
    await expect(decryptOp(encrypted, roomKey)).resolves.toEqual(payload);
  });
});
