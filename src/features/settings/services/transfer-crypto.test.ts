import { describe, expect, it } from "vitest";
import type { BackupFile } from "./backup-service";
import {
  decryptBackup,
  encryptBackup,
  generateTransferCode,
  hashTransferCode,
  normalizeTransferCode,
  TRANSFER_CODE_ALPHABET,
} from "./transfer-crypto";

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

describe("transfer crypto", () => {
  it("generates and normalizes 8-character codes", () => {
    const code = generateTransferCode();
    expect(code).toHaveLength(8);
    expect([...code].every((character) => TRANSFER_CODE_ALPHABET.includes(character))).toBe(
      true,
    );
    expect(normalizeTransferCode("abcd-efgh")).toBe("ABCDEFGH");
    expect(normalizeTransferCode("OIL2-3456")).toBe("01123456");
    expect(normalizeTransferCode("SHORT")).toBeNull();
  });

  it("hashes the normalized code", async () => {
    const first = await hashTransferCode("abcd-efgh");
    const second = await hashTransferCode("ABCD EFGH");
    expect(first).toBe(second);
    expect(first).toMatch(/^[a-f0-9]{64}$/);
  });

  it("round-trips an encrypted backup", async () => {
    const code = "ABCDEFGH";
    const payload = await encryptBackup(backup, code);
    const restored = await decryptBackup(payload, code);
    expect(restored).toEqual(backup);
  });

  it("fails with the wrong code", async () => {
    const payload = await encryptBackup(backup, "ABCDEFGH");
    await expect(decryptBackup(payload, "22222222")).rejects.toThrow(
      "That code did not unlock this transfer.",
    );
  });
});
