import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../../lib/db/database";
import { createFan } from "../../fans/services/fans-service";
import {
  createCategory,
  createScript,
  renameCategory,
  setScriptArchived,
  updateScript,
} from "../../scripts/services/scripts-service";
import { deleteUsageEvent, recordUsage, recordUsageForFans } from "./usage-service";

beforeEach(async () => {
  await Promise.all([
    db.usageEvents.clear(),
    db.scriptFanUses.clear(),
    db.scripts.clear(),
    db.fans.clear(),
    db.categories.clear(),
  ]);
});

async function seedScript(
  text = "Hey there, how are you?",
  categoryId: string | null = null,
) {
  return createScript({
    text,
    categoryId,
    tags: [],
  });
}

function usageInput(fanId: string, scriptId: string) {
  return {
    fan: { kind: "existing" as const, fanId },
    usageType: "original" as const,
    scriptId,
    text: "" as const,
    note: null,
  };
}

describe("usage service", () => {
  it("keeps the exact original snapshot after the source changes", async () => {
    const script = await seedScript("Original base text.");
    const fan = await createFan({ displayName: "NightOwl", note: null });

    const recorded = await recordUsage(usageInput(fan.id, script.id));

    await updateScript(script.id, {
      text: "Rewritten base text.",
      categoryId: null,
      tags: [],
    });

    const stored = await db.usageEvents.get(recorded.event.id);
    expect(stored?.textSnapshot).toBe("Original base text.");
    expect((await db.scripts.get(script.id))?.text).toBe("Rewritten base text.");
  });

  it("snapshots the category and keeps it after renaming or recategorizing", async () => {
    const category = await createCategory({ name: "Sales" });
    const script = await seedScript("Category snapshot text.", category.id);
    const fan = await createFan({ displayName: "NightOwl", note: null });

    const recorded = await recordUsage(usageInput(fan.id, script.id));
    expect(recorded.event.categoryId).toBe(category.id);
    expect(recorded.event.categoryName).toBe("Sales");
    expect(recorded.event.note).toBeNull();

    await renameCategory(category.id, { name: "Old sales" });
    await updateScript(script.id, {
      text: "Category snapshot text.",
      categoryId: null,
      tags: [],
    });

    const stored = await db.usageEvents.get(recorded.event.id);
    expect(stored?.categoryId).toBe(category.id);
    expect(stored?.categoryName).toBe("Sales");
  });

  it("rejects archived fans and scripts", async () => {
    const script = await seedScript("Archived base.");
    const archivedFan = await createFan({ displayName: "Gone", note: null });
    await db.fans.update(archivedFan.id, { status: "archived" });

    const activeFan = await createFan({ displayName: "Here", note: null });
    const archivedScript = await seedScript("Archived script.");
    await setScriptArchived(archivedScript.id, true);

    await expect(recordUsage(usageInput(archivedFan.id, script.id))).rejects.toThrow(
      "Restore the fan",
    );

    await expect(recordUsage(usageInput(activeFan.id, archivedScript.id))).rejects.toThrow(
      "Restore the script",
    );
  });

  it("rejects a missing fan or script without writing anything", async () => {
    const script = await seedScript("Base text.");
    const fan = await createFan({ displayName: "NightOwl", note: null });

    await expect(recordUsage(usageInput("fan_missing", script.id))).rejects.toThrow(
      "no longer exists",
    );
    await expect(recordUsage(usageInput(fan.id, "scr_missing"))).rejects.toThrow(
      "no longer exists",
    );
    expect(await db.usageEvents.count()).toBe(0);
  });

  it("rolls back a new fan when the usage record fails", async () => {
    await expect(
      recordUsage({
        fan: { kind: "new", displayName: "Rollback fan" },
        usageType: "original",
        scriptId: "scr_missing",
        text: "",
        note: null,
      }),
    ).rejects.toThrow("no longer exists");

    expect(await db.usageEvents.count()).toBe(0);
    expect(await db.fans.count()).toBe(0);
  });

  it("deletes one event without touching the fan, script, or other records", async () => {
    const firstScript = await seedScript("Base text.");
    const secondScript = await seedScript("Other text.");
    const fan = await createFan({ displayName: "NightOwl", note: null });
    const first = await recordUsage(usageInput(fan.id, firstScript.id));
    const second = await recordUsage(usageInput(fan.id, secondScript.id));

    await deleteUsageEvent(first.event.id);

    expect(await db.usageEvents.get(first.event.id)).toBeUndefined();
    expect(await db.usageEvents.get(second.event.id)).toBeTruthy();
    expect(await db.fans.get(fan.id)).toBeTruthy();
    expect(await db.scripts.get(firstScript.id)).toBeTruthy();
  });

  it("blocks a second record for the same pair even after the first is deleted", async () => {
    const script = await seedScript("One-time text.");
    const fan = await createFan({ displayName: "NightOwl", note: null });
    const first = await recordUsage(usageInput(fan.id, script.id));

    await deleteUsageEvent(first.event.id);

    await expect(recordUsage(usageInput(fan.id, script.id))).rejects.toThrow(
      "Already recorded for NightOwl",
    );
    expect(await db.usageEvents.count()).toBe(0);
    expect(await db.scriptFanUses.count()).toBe(1);
  });

  it("skips used fans and records the rest", async () => {
    const script = await seedScript("Group text.");
    const used = await createFan({ displayName: "NightOwl", note: null });
    const fresh = await createFan({ displayName: "MoonFox", note: null });
    const first = await recordUsage(usageInput(used.id, script.id));

    const result = await recordUsageForFans({
      fans: [
        { kind: "existing", fanId: used.id },
        { kind: "existing", fanId: fresh.id },
      ],
      usageType: "original",
      scriptId: script.id,
      text: "",
      note: null,
    });

    expect(result.recorded).toHaveLength(1);
    expect(result.recorded[0]?.fan.id).toBe(fresh.id);
    expect(result.skipped[0]?.fan.displayName).toBe("NightOwl");
    expect(result.skipped[0]?.usedAt).toBe(first.event.usedAt);
    expect(await db.usageEvents.count()).toBe(2);
    expect(await db.scriptFanUses.count()).toBe(2);
  });

  it("rejects recording when every selected fan is already used", async () => {
    const script = await seedScript("Solo text.");
    const fan = await createFan({ displayName: "NightOwl", note: null });
    await recordUsage(usageInput(fan.id, script.id));

    await expect(
      recordUsageForFans({
        fans: [{ kind: "existing", fanId: fan.id }],
        usageType: "original",
        scriptId: script.id,
        text: "",
        note: null,
      }),
    ).rejects.toThrow("Already recorded for NightOwl");
    expect(await db.usageEvents.count()).toBe(1);
  });

  it("rejects deleting an event that no longer exists", async () => {
    await expect(deleteUsageEvent("use_missing")).rejects.toThrow("no longer exists");
  });
});
