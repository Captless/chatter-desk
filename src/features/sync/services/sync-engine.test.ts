import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../../lib/db/database";
import type { Script } from "../../../lib/db/schema";
import { createSecret, encryptOp } from "./sync-crypto";
import { initializeShadow, syncNow } from "./sync-engine";
import { pullOps, pushOps } from "./sync-service";

vi.mock("./sync-service", () => ({
  pushOps: vi.fn(),
  pullOps: vi.fn(),
}));

const session = {
  id: "default" as const,
  deviceId: "dev_local",
  roomId: "a".repeat(32),
  roomKey: createSecret(),
  authToken: createSecret(),
  cursor: 0,
  enabled: true,
  pairedAt: "2026-12-14T10:00:00.000Z",
  lastSyncAt: null,
};

function script(id: string, text: string): Script {
  return {
    id,
    text,
    categoryId: null,
    tags: [],
    isFavorite: false,
    status: "active",
    sortOrder: 0,
    createdAt: "2026-12-14T10:00:00.000Z",
    updatedAt: "2026-12-14T10:00:00.000Z",
  };
}

beforeEach(async () => {
  vi.mocked(pushOps).mockReset().mockResolvedValue({ headSeq: 1 });
  vi.mocked(pullOps).mockReset().mockResolvedValue({
    ops: [],
    headSeq: 0,
    hasMore: false,
  });
  await db.syncState.clear();
  await db.syncShadow.clear();
  await db.syncOps.clear();
  await db.scripts.clear();
  await db.syncState.put(session);
});

describe("sync engine", () => {
  it("queues and pushes local changes", async () => {
    await initializeShadow(session.deviceId);
    await db.scripts.put(script("scr_1", "hello"));

    const result = await syncNow();

    expect(result.pushed).toBe(1);
    expect(pushOps).toHaveBeenCalledOnce();
    expect(await db.syncOps.toArray()).toMatchObject([{ pending: 0, recordId: "scr_1" }]);
  });

  it("applies a remote change and advances the cursor", async () => {
    await initializeShadow(session.deviceId);
    const remote = script("scr_remote", "from another device");
    const payload = await encryptOp(
      {
        table: "scripts",
        recordId: remote.id,
        timestamp: Date.now() + 1000,
        deviceId: "dev_remote",
        deleted: false,
        record: remote as unknown as Record<string, unknown>,
      },
      session.roomKey,
    );
    vi.mocked(pullOps).mockResolvedValue({
      ops: [{ seq: 1, id: "op_remote", payload }],
      headSeq: 1,
      hasMore: false,
    });

    const result = await syncNow();

    expect(result.pulled).toBe(1);
    expect(await db.scripts.get("scr_remote")).toEqual(remote);
    expect((await db.syncState.get("default"))?.cursor).toBe(1);
  });
});
