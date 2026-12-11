import { db } from "../../../lib/db/database";
import type { Category, Script } from "../../../lib/db/schema";
import { createId } from "../../../lib/ids";
import { nowIso } from "../../../lib/dates";
import { AppError } from "../../../lib/errors";
import { parseOrThrow } from "../../../lib/validation";
import { runStorage } from "../../../lib/storage";
import {
  categoryInputSchema,
  scriptInputSchema,
  type CategoryInput,
  type ScriptInput,
  dedupeTags,
} from "../schemas";

async function requireScript(id: string): Promise<Script> {
  const script = await db.scripts.get(id);
  if (!script) throw new AppError("That script no longer exists.");
  return script;
}

async function assertCategoryAssignable(
  categoryId: string | null,
  allowArchivedId: string | null = null,
): Promise<void> {
  if (!categoryId) return;
  const category = await db.categories.get(categoryId);
  if (!category) throw new AppError("That category no longer exists.");
  if (category.status === "archived" && category.id !== allowArchivedId) {
    throw new AppError("Choose an active category, or restore that one first.");
  }
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

async function nextScriptSortOrder(categoryId: string | null): Promise<number> {
  const scripts = categoryId
    ? await db.scripts.where("categoryId").equals(categoryId).toArray()
    : await db.scripts.filter((script) => script.categoryId === null).toArray();

  return (
    scripts.reduce((highest, script) => Math.max(highest, script.sortOrder ?? -1), -1) + 1
  );
}

export function validateScriptInput(input: ScriptInput): ScriptInput {
  return parseOrThrow(scriptInputSchema, input);
}

export async function createScript(input: ScriptInput): Promise<Script> {
  const parsed = parseOrThrow(scriptInputSchema, input);

  return runStorage(async () => {
    await assertCategoryAssignable(parsed.categoryId);
    const timestamp = nowIso();
    const script: Script = {
      id: createId("scr"),
      text: parsed.text,
      categoryId: parsed.categoryId,
      tags: dedupeTags(parsed.tags),
      isFavorite: false,
      status: "active",
      sortOrder: await nextScriptSortOrder(parsed.categoryId),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await db.scripts.add(script);
    return script;
  }, "Could not save the script. Browser storage may be unavailable.");
}

export async function updateScript(id: string, input: ScriptInput): Promise<void> {
  const parsed = parseOrThrow(scriptInputSchema, input);

  await runStorage(async () => {
    const existing = await requireScript(id);
    await assertCategoryAssignable(parsed.categoryId, existing.categoryId);
    const categoryChanged = existing.categoryId !== parsed.categoryId;
    await db.scripts.update(id, {
      text: parsed.text,
      categoryId: parsed.categoryId,
      tags: dedupeTags(parsed.tags),
      sortOrder: categoryChanged
        ? await nextScriptSortOrder(parsed.categoryId)
        : (existing.sortOrder ?? 0),
      updatedAt: nowIso(),
    });
  }, "Could not update the script. Your text is still in the editor.");
}

export async function setScriptFavorite(id: string, isFavorite: boolean): Promise<void> {
  await runStorage(async () => {
    await requireScript(id);
    await db.scripts.update(id, { isFavorite, updatedAt: nowIso() });
  }, "Could not update the favorite state.");
}

export async function setScriptArchived(id: string, archived: boolean): Promise<void> {
  await runStorage(async () => {
    const existing = await requireScript(id);
    await db.scripts.update(id, {
      status: archived ? "archived" : "active",
      sortOrder:
        !archived && existing.status === "archived"
          ? await nextScriptSortOrder(existing.categoryId)
          : (existing.sortOrder ?? 0),
      updatedAt: nowIso(),
    });
  }, "Could not change the script archive state.");
}

/**
 * Permanently removes a script. Recorded usage keeps its snapshots, and flow
 * steps that referenced it fall back to the existing "Unavailable script"
 * state, so deleting never silently rewrites history or guides.
 */
export async function deleteScript(id: string): Promise<void> {
  await runStorage(
    () =>
      db.transaction("rw", db.scripts, db.scriptFanUses, async () => {
        await requireScript(id);
        await db.scriptFanUses.where("scriptId").equals(id).delete();
        await db.scripts.delete(id);
      }),
    "Could not delete the script. Browser storage may be unavailable.",
  );
}

export async function reorderScripts(
  categoryId: string,
  orderedIds: string[],
): Promise<void> {
  await runStorage(async () => {
    await db.transaction("rw", db.scripts, async () => {
      const scripts = await db.scripts.where("categoryId").equals(categoryId).toArray();
      const activeIds = scripts
        .filter((script) => script.status === "active")
        .map((script) => script.id);

      if (
        orderedIds.length !== activeIds.length ||
        orderedIds.some((id) => !activeIds.includes(id))
      ) {
        throw new AppError("The script list changed. Try reordering again.");
      }

      // Archived scripts stay after the active ones, so restoring one puts it
      // at the end of the category instead of in the middle.
      const archivedIds = scripts
        .filter((script) => script.status === "archived")
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id.localeCompare(b.id))
        .map((script) => script.id);
      const nextOrder = [...orderedIds, ...archivedIds];

      await Promise.all(
        nextOrder.map((id, index) => db.scripts.update(id, { sortOrder: index })),
      );
    });
  }, "Could not save the new order.");
}

export async function createCategory(input: CategoryInput): Promise<Category> {
  const parsed = parseOrThrow(categoryInputSchema, input);

  return runStorage(async () => {
    const existing = await db.categories.toArray();
    if (
      existing.some(
        (category) => normalizeName(category.name) === normalizeName(parsed.name),
      )
    ) {
      throw new AppError("A category with that name already exists.");
    }

    const timestamp = nowIso();
    const sortOrder =
      existing.reduce((highest, category) => Math.max(highest, category.sortOrder), 0) + 1;
    const category: Category = {
      id: createId("cat"),
      name: parsed.name,
      sortOrder,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await db.categories.add(category);
    return category;
  }, "Could not save the category.");
}

export async function renameCategory(id: string, input: CategoryInput): Promise<void> {
  const parsed = parseOrThrow(categoryInputSchema, input);

  await runStorage(async () => {
    const category = await db.categories.get(id);
    if (!category) throw new AppError("That category no longer exists.");

    const others = await db.categories.toArray();
    const duplicate = others.some(
      (other) =>
        other.id !== id && normalizeName(other.name) === normalizeName(parsed.name),
    );
    if (duplicate) throw new AppError("A category with that name already exists.");

    await db.categories.update(id, { name: parsed.name, updatedAt: nowIso() });
  }, "Could not rename the category.");
}

export async function setCategoryArchived(id: string, archived: boolean): Promise<void> {
  await runStorage(async () => {
    const category = await db.categories.get(id);
    if (!category) throw new AppError("That category no longer exists.");
    await db.categories.update(id, {
      status: archived ? "archived" : "active",
      updatedAt: nowIso(),
    });
  }, "Could not change the category archive state.");
}

/**
 * Permanently removes a category. Its scripts survive as uncategorized and
 * usage events keep their category-name snapshot, so history is unchanged.
 */
export async function deleteCategory(id: string): Promise<void> {
  await runStorage(
    () =>
      db.transaction("rw", db.categories, db.scripts, async () => {
        const category = await db.categories.get(id);
        if (!category) throw new AppError("That category no longer exists.");

        const affected = await db.scripts.where("categoryId").equals(id).toArray();
        if (affected.length > 0) {
          const uncategorized = await db.scripts
            .filter((script) => script.categoryId === null)
            .toArray();
          let order =
            uncategorized.reduce(
              (highest, script) => Math.max(highest, script.sortOrder ?? -1),
              -1,
            ) + 1;
          const timestamp = nowIso();
          await db.scripts.bulkPut(
            affected.map((script) => ({
              ...script,
              categoryId: null,
              sortOrder: order++,
              updatedAt: timestamp,
            })),
          );
        }

        await db.categories.delete(id);
      }),
    "Could not delete the category. Browser storage may be unavailable.",
  );
}
