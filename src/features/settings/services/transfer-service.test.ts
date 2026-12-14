import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BackupFile } from "./backup-service";
import {
  encryptBackup,
  hashTransferCode,
  normalizeTransferCode,
} from "./transfer-crypto";
import {
  createTransfer,
  deleteTransfer,
  fetchTransfer,
  isTransferConfigured,
} from "./transfer-service";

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

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv("VITE_TRANSFER_URL", "https://transfer.test/");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("transfer service", () => {
  it("detects configuration", () => {
    expect(isTransferConfigured()).toBe(true);
    vi.stubEnv("VITE_TRANSFER_URL", "");
    expect(isTransferConfigured()).toBe(false);
  });

  it("uploads an encrypted snapshot", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ expiresAt: "2026-12-14T10:10:00.000Z" }),
    } as Response);

    const result = await createTransfer(backup, "ABCDEFGH");
    expect(result.code).toBe("ABCDEFGH");
    expect(result.expiresAt).toBe("2026-12-14T10:10:00.000Z");

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://transfer.test/transfer");
    expect(init.method).toBe("POST");
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body.codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(typeof body.ciphertext).toBe("string");
  });

  it("downloads and decrypts a snapshot", async () => {
    const code = "ABCDEFGH";
    const encrypted = await encryptBackup(backup, code);
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ...encrypted,
        createdAt: "2026-12-14T10:00:00.000Z",
        expiresAt: "2026-12-14T10:10:00.000Z",
        attemptsRemaining: 4,
      }),
    } as Response);

    const result = await fetchTransfer(code);
    expect(result.backup).toEqual(backup);
    expect(result.recordCount).toBe(0);

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toBe(`https://transfer.test/transfer/${await hashTransferCode(code)}`);
  });

  it("deletes a transfer", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 204 } as Response);
    await deleteTransfer("ABCDEFGH");
    expect(fetchMock).toHaveBeenCalledWith(
      `https://transfer.test/transfer/${await hashTransferCode("ABCDEFGH")}`,
      { method: "DELETE" },
    );
  });

  it("maps a missing code to a clear error", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ error: "nope" }),
    } as Response);

    await expect(fetchTransfer(normalizeTransferCode("ABCD-EFGH") ?? "")).rejects.toThrow(
      "That code is invalid or expired.",
    );
  });
});
