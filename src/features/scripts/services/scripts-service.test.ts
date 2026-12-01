import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../../lib/db/database";
import {
  createCategory,
  createScript,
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
    db.fans.clear(),
    db.flows.clear(),
    db.flowSteps.clear(),
  ]);
});

describe("scripts service", () => {
  it("rejects whitespace-only script text", async () => {
    await expect(
      createScript({ text: "   \n  ", categoryId: null, subcategory: null, tags: [] }),
    ).rejects.toThrow("Add the script text");
  });

  it("trims and saves a script, then edits it in place", async () => {
    const created = await createScript({
      text: "  Original opening  ",
      categoryId: null,
      subcategory: null,
      tags: [" warm ", "warm"],
    });
    expect(created.text).toBe("Original opening");
    expect(created.tags).toEqual(["warm"]);

    await updateScript(created.id, {
      text: "Edited opening",
      categoryId: null,
      subcategory: null,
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
        subcategory: null,
        tags: [],
      }),
    ).rejects.toThrow("active category");
  });

  it("keeps the category reference when its category is archived", async () => {
    const category = await createCategory({ name: "Opener" });
    const script = await createScript({
      text: "Hello",
      categoryId: category.id,
      subcategory: null,
      tags: [],
    });

    await setCategoryArchived(category.id, true);

    await updateScript(script.id, {
      text: "Hello again",
      categoryId: category.id,
      subcategory: null,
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
      subcategory: null,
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
      subcategory: null,
      tags: [],
    });

    await deleteScript(script.id);

    expect(await db.scripts.get(script.id)).toBeUndefined();
    await expect(deleteScript(script.id)).rejects.toThrow("no longer exists");
  });

  it("appends new scripts and keeps their order when edited", async () => {
    const category = await createCategory({ name: "Flow" });
    const first = await createScript({
      text: "First",
      categoryId: category.id,
      subcategory: null,
      tags: [],
    });
    const second = await createScript({
      text: "Second",
      categoryId: category.id,
      subcategory: null,
      tags: [],
    });

    expect(first.sortOrder).toBe(0);
    expect(second.sortOrder).toBe(1);

    await updateScript(first.id, {
      text: "First, updated",
      categoryId: category.id,
      subcategory: null,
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
      subcategory: null,
      tags: [],
    });
    const second = await createScript({
      text: "Second",
      categoryId: firstCategory.id,
      subcategory: null,
      tags: [],
    });
    const third = await createScript({
      text: "Third",
      categoryId: firstCategory.id,
      subcategory: null,
      tags: [],
    });
    const other = await createScript({
      text: "Other category",
      categoryId: secondCategory.id,
      subcategory: null,
      tags: [],
    });

    await reorderScripts(firstCategory.id, [third.id, first.id, second.id]);

    expect((await db.scripts.get(third.id))?.sortOrder).toBe(0);
    expect((await db.scripts.get(first.id))?.sortOrder).toBe(1);
    expect((await db.scripts.get(second.id))?.sortOrder).toBe(2);

    await updateScript(first.id, {
      text: "Moved",
      categoryId: secondCategory.id,
      subcategory: null,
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
      subcategory: null,
      tags: [],
    });
    await createScript({
      text: "Second",
      categoryId: category.id,
      subcategory: null,
      tags: [],
    });

    await expect(reorderScripts(category.id, [first.id])).rejects.toThrow("list changed");
  });

  it("rejects editing a record that no longer exists", async () => {
    await expect(
      updateScript("scr_missing", {
        text: "Hello",
        categoryId: null,
        subcategory: null,
        tags: [],
      }),
    ).rejects.toThrow("no longer exists");
  });
});
