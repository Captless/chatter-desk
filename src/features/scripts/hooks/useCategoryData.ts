import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../../lib/db/database";

/** Active scripts in most-recently-touched order, for parent pickers. */
export function useActiveScripts() {
  return useLiveQuery(async () => {
    const scripts = await db.scripts.where("status").equals("active").toArray();
    scripts.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return scripts;
  }, []);
}

export function useCategories() {
  return useLiveQuery(async () => {
    const categories = await db.categories.toArray();
    categories.sort((a, b) => a.sortOrder - b.sortOrder);
    return categories;
  }, []);
}

/** Script counts per category, including archived scripts. */
export function useCategoryUsage() {
  return useLiveQuery(async () => {
    const [categories, scripts] = await Promise.all([
      db.categories.toArray(),
      db.scripts.toArray(),
    ]);

    categories.sort((a, b) => a.sortOrder - b.sortOrder);

    const counts = new Map<string, number>();
    for (const script of scripts) {
      if (!script.categoryId) continue;
      counts.set(script.categoryId, (counts.get(script.categoryId) ?? 0) + 1);
    }

    return { categories, counts };
  }, []);
}
