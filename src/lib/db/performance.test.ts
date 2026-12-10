import { beforeEach, describe, expect, it } from "vitest";
import { Dexie } from "dexie";
import { db } from "./database";
import type { Category, Fan, Script, UsageEvent } from "./schema";
import { buildScriptLibrary } from "../../features/scripts/library";
import { buildFanDirectory } from "../../features/fans/directory";

const timestamp = "2026-01-01T00:00:00.000Z";

beforeEach(async () => {
  await Promise.all([
    db.usageEvents.clear(),
    db.scriptFanUses.clear(),
    db.scripts.clear(),
    db.fans.clear(),
    db.categories.clear(),
  ]);
});

describe("realistic data volume", () => {
  it("keeps common list, search, and history reads responsive", async () => {
    const categories: Category[] = Array.from({ length: 4 }, (_, index) => ({
      id: `cat_${index}`,
      name: `Category ${index}`,
      sortOrder: index,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    }));
    const scripts: Script[] = Array.from({ length: 500 }, (_, index) => ({
      id: `scr_${index}`,
      text: `Message number ${index}. A practical note for a returning fan.`,
      categoryId: `cat_${index % 4}`,
      tags: [`tag${index % 8}`],
      isFavorite: index % 11 === 0,
      status: "active",
      sortOrder: index,
      createdAt: timestamp,
      updatedAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
    }));
    const fans: Fan[] = Array.from({ length: 500 }, (_, index) => ({
      id: `fan_${index}`,
      displayName: `Fan ${index}`,
      note: null,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    }));
    const usageEvents: UsageEvent[] = Array.from({ length: 10_000 }, (_, index) => {
      const scriptIndex = index % 500;
      const fanIndex = (Math.floor(index / 500) + scriptIndex) % 500;
      const categoryIndex = scriptIndex % 4;
      return {
        id: `use_${index}`,
        fanId: `fan_${fanIndex}`,
        scriptId: `scr_${scriptIndex}`,
        categoryId: `cat_${categoryIndex}`,
        categoryName: `Category ${categoryIndex}`,
        usageType: "original",
        textSnapshot: scripts[scriptIndex]?.text ?? "Message.",
        usedAt: new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString(),
        note: null,
      };
    });

    await db.categories.bulkAdd(categories);
    await db.scripts.bulkAdd(scripts);
    await db.fans.bulkAdd(fans);
    await db.usageEvents.bulkAdd(usageEvents);

    const libraryStarted = performance.now();
    const library = buildScriptLibrary(
      { scripts, categories },
      {
        query: "not present in any message",
        categoryId: null,
        favoritesOnly: false,
        showArchived: false,
      },
    );
    const libraryMs = performance.now() - libraryStarted;

    const directoryStarted = performance.now();
    const directory = buildFanDirectory(fans, usageEvents, {
      query: "fan 49",
      showArchived: false,
    });
    const directoryMs = performance.now() - directoryStarted;

    const scriptHistoryStarted = performance.now();
    const scriptEvents = await db.usageEvents
      .where("[scriptId+usedAt]")
      .between(["scr_17", Dexie.minKey], ["scr_17", Dexie.maxKey])
      .reverse()
      .toArray();
    const scriptHistoryMs = performance.now() - scriptHistoryStarted;

    const fanHistoryStarted = performance.now();
    const fanEvents = await db.usageEvents
      .where("[fanId+usedAt]")
      .between(["fan_17", Dexie.minKey], ["fan_17", Dexie.maxKey])
      .reverse()
      .toArray();
    const fanHistoryMs = performance.now() - fanHistoryStarted;

    expect(library.items).toHaveLength(0);
    expect(library.totalScripts).toBe(500);
    expect(directory.length).toBeGreaterThan(0);
    expect(scriptEvents).toHaveLength(20);
    expect(fanEvents).toHaveLength(20);

    const measurements = {
      libraryMs: Math.round(libraryMs),
      directoryMs: Math.round(directoryMs),
      scriptHistoryMs: Math.round(scriptHistoryMs),
      fanHistoryMs: Math.round(fanHistoryMs),
    };
    console.info("realistic-volume timings", measurements);

    expect(libraryMs).toBeLessThan(1000);
    expect(directoryMs).toBeLessThan(1000);
    expect(scriptHistoryMs).toBeLessThan(1000);
    expect(fanHistoryMs).toBeLessThan(1000);
  }, 30_000);
});
