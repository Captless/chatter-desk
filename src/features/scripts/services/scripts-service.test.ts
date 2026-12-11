import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../../lib/db/database";
import {
  createCategory,
  createScript,
  deleteCategory,
  deleteScript,
  reorderScripts,
  setCategoryArchived,
  setScriptArchived,
  updateScript,
} from "./scripts-service";

beforeEach(async () => {
  await Promise.all([
    db.scripts.clear(),
    db.categories.clear(),
    db.usageEvents.clear(),
    db.scriptFanUses.clear(),
    db.fans.clear(),
    db.flows.clear(),
    db.flowSteps.clear(),
  ]);
});

describe("scripts service", () => {
  it("rejects whitespace-only script text", async () => {
    await expect(
      createScript({ text: "   \n  ", categoryId: null, tags: [] }),
    ).rejects.toThrow("Add the script text");
  });

  it("trims and saves a script, then edits it in place", async () => {
    const created = await createScript({
      text: "  Original opening  ",
      categoryId: null,
      tags: [" warm ", "warm"],
    });
    expect(created.text).toBe("Original opening");
    expect(created.tags).toEqual(["warm"]);

    await updateScript(created.id, {
      text: "Edited opening",
      categoryId: null,
      tags: [],
    });

    const storedScript = await db.scripts.get(created.id);
    expect(storedScript?.text).toBe("Edited opening");
    expect(storedScript?.id).toBe(created.id);
  });

  it("prevents duplicate category names after trimming and case folding", async () => {
    const category = await createCategory({ name: "  Follow Up " });
    expect(category.name).toBe("Follow Up");

    await expect(createCategory({ name: "follow up" })).rejects.toThrow("already exists");
  });

  it("does not assign an archived category to a new script", async () => {
    const category = await createCategory({ name: "Old" });
    await setCategoryArchived(category.id, true);

    await expect(
      createScript({
        text: "Hello",
        categoryId: category.id,
        tags: [],
      }),
    ).rejects.toThrow("active category");
  });

  it("keeps the category reference when its category is archived", async () => {
    const category = await createCategory({ name: "Opener" });
    const script = await createScript({
      text: "Hello",
      categoryId: category.id,
      tags: [],
    });

    await setCategoryArchived(category.id, true);

    await updateScript(script.id, {
      text: "Hello again",
      categoryId: category.id,
      tags: [],
    });

    const storedScript = await db.scripts.get(script.id);
    const storedCategory = await db.categories.get(category.id);
    expect(storedScript?.text).toBe("Hello again");
    expect(storedScript?.categoryId).toBe(category.id);
    expect(storedCategory?.status).toBe("archived");
  });

  it("archives a script without deleting it", async () => {
    const script = await createScript({
      text: "Hello",
      categoryId: null,
      tags: [],
    });
    await setScriptArchived(script.id, true);

    const stored = await db.scripts.get(script.id);
    expect(stored?.status).toBe("archived");
    expect(stored?.text).toBe("Hello");
  });

  it("deletes a script permanently and rejects missing records", async () => {
    const script = await createScript({
      text: "Hello",
      categoryId: null,
      tags: [],
    });
    const timestamp = "2026-01-01T12:00:00.000Z";
    await db.scriptFanUses.add({
      id: `fan_1::${script.id}`,
      fanId: "fan_1",
      scriptId: script.id,
      firstUsedAt: timestamp,
      lastUsedAt: timestamp,
    });

    await deleteScript(script.id);

    expect(await db.scripts.get(script.id)).toBeUndefined();
    expect(await db.scriptFanUses.count()).toBe(0);
    await expect(deleteScript(script.id)).rejects.toThrow("no longer exists");
  });

  it("appends new scripts and keeps their order when edited", async () => {
    const category = await createCategory({ name: "Flow" });
    const first = await createScript({
      text: "First",
      categoryId: category.id,
      tags: [],
    });
    const second = await createScript({
      text: "Second",
      categoryId: category.id,
      tags: [],
    });

    expect(first.sortOrder).toBe(0);
    expect(second.sortOrder).toBe(1);

    await updateScript(first.id, {
      text: "First, updated",
      categoryId: category.id,
      tags: [],
    });

    const stored = await db.scripts.get(first.id);
    expect(stored?.text).toBe("First, updated");
    expect(stored?.sortOrder).toBe(0);
  });

  it("reorders a category and appends a script moved to another category", async () => {
    const firstCategory = await createCategory({ name: "First" });
    const secondCategory = await createCategory({ name: "Second" });
    const first = await createScript({
      text: "First",
      categoryId: firstCategory.id,
      tags: [],
    });
    const second = await createScript({
      text: "Second",
      categoryId: firstCategory.id,
      tags: [],
    });
    const third = await createScript({
      text: "Third",
      categoryId: firstCategory.id,
      tags: [],
    });
    const other = await createScript({
      text: "Other category",
      categoryId: secondCategory.id,
      tags: [],
    });

    await reorderScripts(firstCategory.id, [third.id, first.id, second.id]);

    expect((await db.scripts.get(third.id))?.sortOrder).toBe(0);
    expect((await db.scripts.get(first.id))?.sortOrder).toBe(1);
    expect((await db.scripts.get(second.id))?.sortOrder).toBe(2);

    await updateScript(first.id, {
      text: "Moved",
      categoryId: secondCategory.id,
      tags: [],
    });

    expect((await db.scripts.get(other.id))?.sortOrder).toBe(0);
    expect((await db.scripts.get(first.id))?.sortOrder).toBe(1);
  });

  it("rejects an incomplete or stale order", async () => {
    const category = await createCategory({ name: "Flow" });
    const first = await createScript({
      text: "First",
      categoryId: category.id,
      tags: [],
    });
    await createScript({
      text: "Second",
      categoryId: category.id,
      tags: [],
    });

    await expect(reorderScripts(category.id, [first.id])).rejects.toThrow("list changed");
  });

  it("rejects editing a record that no longer exists", async () => {
    await expect(
      updateScript("scr_missing", {
        text: "Hello",
        categoryId: null,
        tags: [],
      }),
    ).rejects.toThrow("no longer exists");
  });

  it("deletes a category, keeps its scripts, and preserves usage snapshots", async () => {
    const category = await createCategory({ name: "Warm up" });
    const script = await createScript({
      text: "Hello",
      categoryId: category.id,
      tags: [],
    });
    await db.usageEvents.add({
      id: "use_cat",
      fanId: "fan_1",
      scriptId: script.id,
      categoryId: category.id,
      categoryName: category.name,
      usageType: "original",
      textSnapshot: "Hello",
      usedAt: "2026-01-01T12:00:00.000Z",
      note: null,
    });

    await deleteCategory(category.id);

    expect(await db.categories.get(category.id)).toBeUndefined();
    expect(await db.scripts.get(script.id)).toMatchObject({ categoryId: null });
    expect(await db.usageEvents.get("use_cat")).toMatchObject({
      categoryId: category.id,
      categoryName: "Warm up",
    });
    await expect(deleteCategory(category.id)).rejects.toThrow("no longer exists");
  });
});
