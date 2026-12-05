import { describe, expect, it } from "vitest";
import type { Category, Script } from "../../lib/db/schema";
import { buildScriptLibrary, groupScriptItems, type ScriptListItem } from "./library";

const timestamp = "2026-01-01T12:00:00.000Z";

function makeScript(overrides: Partial<Script> & Pick<Script, "id" | "text">): Script {
  return {
    categoryId: null,
    subcategory: null,
    tags: [],
    isFavorite: false,
    status: "active",
    sortOrder: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
    ...overrides,
  };
}

const category: Category = {
  id: "cat_opener",
  name: "Opener",
  sortOrder: 1,
  status: "active",
  createdAt: timestamp,
  updatedAt: timestamp,
};

describe("buildScriptLibrary", () => {
  const opener = makeScript({
    id: "s1",
    text: "Hey there, how is your evening going?",
    categoryId: category.id,
    tags: ["warm"],
    isFavorite: true,
    createdAt: "2026-01-01T12:00:00.000Z",
    updatedAt: "2026-02-02T12:00:00.000Z",
  });
  const followUp = makeScript({
    id: "s2",
    text: "Just checking in",
    status: "archived",
    createdAt: "2026-02-01T12:00:00.000Z",
    updatedAt: "2026-03-01T12:00:00.000Z",
  });

  const data = {
    scripts: [opener, followUp],
    categories: [category],
  };

  const defaultFilters = {
    query: "",
    categoryId: null,
    favoritesOnly: false,
    showArchived: false,
  };

  it("defaults to active scripts and reports archive counts", () => {
    const result = buildScriptLibrary(data, defaultFilters);
    expect(result.items.map((item) => item.script.id)).toEqual(["s1"]);
    expect(result.totalScripts).toBe(2);
    expect(result.activeCount).toBe(1);
    expect(result.archivedCount).toBe(1);
  });

  it("shows only archived scripts in archive view", () => {
    const result = buildScriptLibrary(data, { ...defaultFilters, showArchived: true });
    expect(result.items.map((item) => item.script.id)).toEqual(["s2"]);
  });

  it("matches script text case-insensitively and ignores surrounding whitespace", () => {
    const result = buildScriptLibrary(data, { ...defaultFilters, query: "  EVENING " });
    expect(result.items.map((item) => item.script.id)).toEqual(["s1"]);
  });

  it("matches category and tag text case-insensitively", () => {
    const byCategory = buildScriptLibrary(data, { ...defaultFilters, query: "opener" });
    expect(byCategory.items.map((item) => item.script.id)).toEqual(["s1"]);

    const byTag = buildScriptLibrary(data, { ...defaultFilters, query: "WARM" });
    expect(byTag.items.map((item) => item.script.id)).toEqual(["s1"]);
  });

  it("does not search or include archived scripts in the active view", () => {
    const result = buildScriptLibrary(data, {
      ...defaultFilters,
      query: "checking in",
    });
    expect(result.items).toHaveLength(0);
  });

  it("combines favorite and category filters", () => {
    expect(
      buildScriptLibrary(data, { ...defaultFilters, favoritesOnly: true }).items,
    ).toHaveLength(1);
    expect(
      buildScriptLibrary(data, { ...defaultFilters, categoryId: category.id }).items,
    ).toHaveLength(1);
    expect(
      buildScriptLibrary(data, {
        ...defaultFilters,
        categoryId: "missing",
      }).items,
    ).toHaveLength(0);
  });

  it("sorts oldest to newest in the all-categories view", () => {
    const bothActive = {
      ...data,
      scripts: [opener, { ...followUp, status: "active" as const }],
    };
    const result = buildScriptLibrary(bothActive, defaultFilters);
    expect(result.items.map((item) => item.script.id)).toEqual(["s1", "s2"]);
  });

  it("uses manual order inside a selected category", () => {
    const ordered = {
      ...data,
      scripts: [
        makeScript({
          id: "s3",
          text: "Second in manual order",
          categoryId: category.id,
          sortOrder: 1,
          createdAt: "2026-04-01T12:00:00.000Z",
        }),
        makeScript({
          id: "s4",
          text: "First in manual order",
          categoryId: category.id,
          sortOrder: 0,
          createdAt: "2026-01-01T12:00:00.000Z",
        }),
      ],
    };

    const result = buildScriptLibrary(ordered, {
      ...defaultFilters,
      categoryId: category.id,
    });
    expect(result.items.map((item) => item.script.id)).toEqual(["s4", "s3"]);
  });
});

describe("groupScriptItems", () => {
  const welcome: Category = {
    id: "cat_welcome",
    name: "Welcome",
    sortOrder: 0,
    status: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  function item(id: string, category: Category | null): ScriptListItem {
    return {
      script: makeScript({ id, text: id, categoryId: category?.id ?? null }),
      category,
    };
  }

  it("groups by category in sort order with uncategorized last", () => {
    const groups = groupScriptItems([
      item("s1", null),
      item("s2", category),
      item("s3", welcome),
      item("s4", category),
    ]);

    expect(groups.map((group) => group.label)).toEqual([
      "Welcome",
      "Opener",
      "No category",
    ]);
    expect(groups.map((group) => group.items.map((row) => row.script.id))).toEqual([
      ["s3"],
      ["s2", "s4"],
      ["s1"],
    ]);
  });
});
