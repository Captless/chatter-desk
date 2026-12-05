import type { Category, Script } from "../../lib/db/schema";
import { containsSearch, normalizeForSearch } from "../../lib/text";

export type ScriptLibraryData = {
  scripts: Script[];
  categories: Category[];
};

export type ScriptLibraryFilters = {
  query: string;
  categoryId: string | null;
  favoritesOnly: boolean;
  showArchived: boolean;
};

export type ScriptListItem = {
  script: Script;
  category: Category | null;
};

export type ScriptLibraryResult = {
  items: ScriptListItem[];
  totalScripts: number;
  activeCount: number;
  archivedCount: number;
};

export type ScriptGroup = {
  key: string;
  label: string;
  sortOrder: number;
  items: ScriptListItem[];
};

/** Groups library rows by category for display, keeping uncategorized last. */
export function groupScriptItems(items: ScriptListItem[]): ScriptGroup[] {
  const groups = new Map<string, ScriptGroup>();

  for (const item of items) {
    const key = item.category?.id ?? "uncategorized";
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        label: item.category?.name ?? "No category",
        sortOrder: item.category?.sortOrder ?? Number.MAX_SAFE_INTEGER,
        items: [],
      };
      groups.set(key, group);
    }
    group.items.push(item);
  }

  return [...groups.values()].sort(
    (a, b) =>
      a.sortOrder - b.sortOrder || a.label.localeCompare(b.label, undefined, { sensitivity: "base" }),
  );
}

export function buildScriptLibrary(
  data: ScriptLibraryData,
  filters: ScriptLibraryFilters,
): ScriptLibraryResult {
  const { query, categoryId, favoritesOnly, showArchived } = filters;
  const categoryById = new Map(data.categories.map((category) => [category.id, category]));
  const needle = normalizeForSearch(query);
  const items: ScriptListItem[] = [];

  for (const script of data.scripts) {
    const isArchived = script.status === "archived";
    if (isArchived !== showArchived) continue;
    if (favoritesOnly && !script.isFavorite) continue;
    if (categoryId && script.categoryId !== categoryId) continue;

    const category = script.categoryId
      ? (categoryById.get(script.categoryId) ?? null)
      : null;

    if (needle) {
      const matchesScript =
        containsSearch(script.text, needle) ||
        containsSearch(script.subcategory ?? "", needle) ||
        containsSearch(category?.name ?? "", needle) ||
        script.tags.some((tag) => containsSearch(tag, needle));

      if (!matchesScript) continue;
    }

    items.push({ script, category });
  }

  items.sort((a, b) => {
    if (categoryId) {
      const byOrder = (a.script.sortOrder ?? 0) - (b.script.sortOrder ?? 0);
      if (byOrder !== 0) return byOrder;
    }

    const byCreated = a.script.createdAt.localeCompare(b.script.createdAt);
    if (byCreated !== 0) return byCreated;
    return a.script.id.localeCompare(b.script.id);
  });

  return {
    items,
    totalScripts: data.scripts.length,
    activeCount: data.scripts.filter((script) => script.status === "active").length,
    archivedCount: data.scripts.filter((script) => script.status === "archived").length,
  };
}
