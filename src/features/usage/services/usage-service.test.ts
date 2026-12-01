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
import { deleteUsageEvent, recordUsage } from "./usage-service";

beforeEach(async () => {
  await Promise.all([
    db.usageEvents.clear(),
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
    subcategory: null,
    tags: [],
  });
}

function usageInput(
  fanId: string,
  scriptId: string | null,
  overrides: Partial<{
    usageType: "original" | "edited" | "custom";
    text: string;
    note: string | null;
  }> = {},
) {
  return {
    fan: { kind: "existing" as const, fanId },
    usageType: "original" as const,
    scriptId,
    text: "",
    note: null,
    ...overrides,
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
      subcategory: null,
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

    await renameCategory(category.id, { name: "Old sales" });
    await updateScript(script.id, {
      text: "Category snapshot text.",
      categoryId: null,
      subcategory: null,
      tags: [],
    });

    const stored = await db.usageEvents.get(recorded.event.id);
    expect(stored?.categoryId).toBe(category.id);
    expect(stored?.categoryName).toBe("Sales");
  });

  it("stores the edited text exactly, trimmed, instead of the source", async () => {
    const script = await seedScript("Source text.");
    const fan = await createFan({ displayName: "NightOwl", note: null });

    const result = await recordUsage(
      usageInput(fan.id, script.id, {
        usageType: "edited",
        text: "  Actually sent this.  ",
        note: "  Shortened it  ",
      }),
    );

    expect(result.event.textSnapshot).toBe("Actually sent this.");
    expect(result.event.usageType).toBe("edited");
    expect(result.event.note).toBe("Shortened it");
  });

  it("rejects archived fans and scripts", async () => {
    const archivedFan = await createFan({ displayName: "Gone", note: null });
    await db.fans.update(archivedFan.id, { status: "archived" });

    const activeFan = await createFan({ displayName: "Here", note: null });
    const archivedScript = await seedScript("Archived base.");
    await setScriptArchived(archivedScript.id, true);

    await expect(
      recordUsage(usageInput(archivedFan.id, null, { usageType: "custom", text: "Hi" })),
    ).rejects.toThrow("Restore the fan");

    await expect(recordUsage(usageInput(activeFan.id, archivedScript.id))).rejects.toThrow(
      "Restore the script",
    );
  });

  it("keeps custom messages unlinked, or links a script with its category", async () => {
    const category = await createCategory({ name: "Follow-up" });
    const fan = await createFan({ displayName: "NightOwl", note: null });
    const script = await seedScript("Linkable base.", category.id);

    const unlinked = await recordUsage(
      usageInput(fan.id, null, { usageType: "custom", text: "Fully custom text." }),
    );
    expect(unlinked.event.scriptId).toBeNull();
    expect(unlinked.event.categoryId).toBeNull();
    expect(unlinked.event.categoryName).toBeNull();

    const linked = await recordUsage(
      usageInput(fan.id, script.id, { usageType: "custom", text: "Linked custom text." }),
    );
    expect(linked.event.scriptId).toBe(script.id);
    expect(linked.event.categoryId).toBe(category.id);
    expect(linked.event.categoryName).toBe("Follow-up");
  });

  it("rejects a missing fan without writing anything", async () => {
    await expect(
      recordUsage(usageInput("fan_missing", null, { usageType: "custom", text: "Hi" })),
    ).rejects.toThrow("no longer exists");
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
    const script = await seedScript("Base text.");
    const fan = await createFan({ displayName: "NightOwl", note: null });
    const first = await recordUsage(usageInput(fan.id, script.id));
    const second = await recordUsage(usageInput(fan.id, script.id));

    await deleteUsageEvent(first.event.id);

    expect(await db.usageEvents.get(first.event.id)).toBeUndefined();
    expect(await db.usageEvents.get(second.event.id)).toBeTruthy();
    expect(await db.fans.get(fan.id)).toBeTruthy();
    expect(await db.scripts.get(script.id)).toBeTruthy();
  });

  it("rejects deleting an event that no longer exists", async () => {
    await expect(deleteUsageEvent("use_missing")).rejects.toThrow("no longer exists");
  });
});
