import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../../lib/db/database";
import { createFan, deleteFan, setFanArchived, updateFan } from "./fans-service";

beforeEach(async () => {
  await Promise.all([db.fans.clear(), db.usageEvents.clear(), db.scriptFanUses.clear()]);
});

describe("fans service", () => {
  it("trims and persists a fan alias with an optional note", async () => {
    const fan = await createFan({ displayName: "  NightOwl  ", note: " Met in stream " });
    expect(fan.displayName).toBe("NightOwl");
    expect(fan.note).toBe("Met in stream");
    expect(fan.status).toBe("active");
    expect(await db.fans.get(fan.id)).toBeTruthy();
  });

  it("rejects blank aliases", async () => {
    await expect(createFan({ displayName: "   ", note: null })).rejects.toThrow(
      "Enter a fan alias",
    );
  });

  it("allows duplicate aliases as separate records", async () => {
    const first = await createFan({ displayName: "Alex", note: null });
    const second = await createFan({ displayName: "alex", note: null });
    expect(first.id).not.toBe(second.id);
    expect(await db.fans.count()).toBe(2);
  });

  it("updates and archives without deleting the record", async () => {
    const fan = await createFan({ displayName: "NightOwl", note: null });
    await updateFan(fan.id, { displayName: "Night Owl", note: "Prefers short messages" });
    await setFanArchived(fan.id, true);

    const stored = await db.fans.get(fan.id);
    expect(stored?.displayName).toBe("Night Owl");
    expect(stored?.note).toBe("Prefers short messages");
    expect(stored?.status).toBe("archived");
  });

  it("rejects updating a missing fan", async () => {
    await expect(
      updateFan("fan_missing", { displayName: "Ghost", note: null }),
    ).rejects.toThrow("no longer exists");
  });

  it("deletes the fan but keeps its usage records", async () => {
    const fan = await createFan({ displayName: "NightOwl", note: null });
    await db.usageEvents.add({
      id: "evt_fan",
      fanId: fan.id,
      scriptId: null,
      categoryId: null,
      categoryName: null,
      usageType: "original",
      textSnapshot: "Sent text",
      usedAt: "2026-01-01T12:00:00.000Z",
      note: null,
    });

    await deleteFan(fan.id);

    expect(await db.fans.get(fan.id)).toBeUndefined();
    expect(await db.usageEvents.get("evt_fan")).toBeTruthy();
  });

  it("rejects deleting a missing fan", async () => {
    await expect(deleteFan("fan_missing")).rejects.toThrow("no longer exists");
  });

  it("deletes one-use markers with the fan", async () => {
    const fan = await createFan({ displayName: "NightOwl", note: null });
    const timestamp = "2026-01-01T12:00:00.000Z";
    await db.scriptFanUses.add({
      id: `${fan.id}::scr_1`,
      fanId: fan.id,
      scriptId: "scr_1",
      firstUsedAt: timestamp,
      lastUsedAt: timestamp,
    });

    await deleteFan(fan.id);

    expect(await db.scriptFanUses.count()).toBe(0);
  });
});
