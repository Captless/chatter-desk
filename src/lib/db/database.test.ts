import { afterEach, describe, expect, it } from "vitest";
import { Dexie } from "dexie";
import { ChatterDeskDatabase } from "./database";
import { SCHEMA_V1, SCHEMA_V7 } from "./migrations";
import { createId } from "../ids";
import type { Category, Fan, SalesFlow, SalesFlowStep, Script, UsageEvent } from "./schema";

let database: ChatterDeskDatabase;

function createDatabase(): ChatterDeskDatabase {
  database = new ChatterDeskDatabase(`chatter-desk-test-${crypto.randomUUID()}`);
  return database;
}

afterEach(async () => {
  if (database) {
    await database.delete();
  }
});

describe("ChatterDeskDatabase", () => {
  it("starts with no categories", async () => {
    const db = createDatabase();
    await db.open();

    expect(await db.categories.count()).toBe(0);

    await db.close();
    await db.open();
    expect(await db.categories.count()).toBe(0);
  });

  it("supports newest-first usage queries for one script", async () => {
    const db = createDatabase();
    const timestamp = new Date().toISOString();

    const category: Category = {
      id: createId("cat"),
      name: "Opener",
      sortOrder: 0,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const script: Script = {
      id: createId("scr"),
      text: "Opening message",
      categoryId: category.id,
      tags: [],
      isFavorite: false,
      status: "active",
      sortOrder: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const fan: Fan = {
      id: createId("fan"),
      displayName: "NightOwl",
      note: null,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await db.categories.add(category);
    await db.scripts.add(script);
    await db.fans.add(fan);

    const earlier: UsageEvent = {
      id: createId("use"),
      fanId: fan.id,
      scriptId: script.id,
      categoryId: category.id,
      categoryName: category.name,
      usageType: "original",
      textSnapshot: script.text,
      usedAt: "2026-01-01T10:00:00.000Z",
      note: null,
    };
    const later: UsageEvent = {
      id: createId("use"),
      fanId: fan.id,
      scriptId: script.id,
      categoryId: category.id,
      categoryName: category.name,
      usageType: "original",
      textSnapshot: "Opening message, warmer",
      usedAt: "2026-01-02T10:00:00.000Z",
      note: null,
    };
    await db.usageEvents.bulkAdd([earlier, later]);

    const events = await db.usageEvents
      .where("[scriptId+usedAt]")
      .between([script.id, Dexie.minKey], [script.id, Dexie.maxKey])
      .reverse()
      .toArray();

    expect(events.map((event) => event.id)).toEqual([later.id, earlier.id]);
  });

  it("upgrades version-one data, drops variations, and restores manual order", async () => {
    const name = `chatter-desk-test-${crypto.randomUUID()}`;
    const legacy = new Dexie(name);
    legacy.version(1).stores(SCHEMA_V1);
    await legacy.open();

    const timestamp = "2026-01-01T12:00:00.000Z";
    const category: Category = {
      id: createId("cat"),
      name: "Sales",
      sortOrder: 0,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const script: Omit<Script, "sortOrder"> = {
      id: createId("scr"),
      text: "Opening message",
      categoryId: category.id,
      tags: [],
      isFavorite: false,
      status: "active",
      createdAt: timestamp,
      updatedAt: "2026-03-02T12:00:00.000Z",
    };
    const olderScript: Omit<Script, "sortOrder"> = {
      ...script,
      id: createId("scr"),
      text: "Older opening",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T12:00:00.000Z",
    };
    const fan: Fan = {
      id: createId("fan"),
      displayName: "NightOwl",
      note: null,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const flow: SalesFlow = {
      id: createId("flw"),
      name: "First contact",
      description: null,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const eventId = createId("use");
    const stepId = createId("stp");
    const variationId = createId("var");

    await legacy.table("categories").add(category);
    await legacy.table("scripts").bulkAdd([script, olderScript]);
    await legacy.table("fans").add(fan);
    await legacy.table("flows").add(flow);
    await legacy.table("variations").add({
      id: variationId,
      scriptId: script.id,
      text: "Warmer opening",
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    await legacy.table("usageEvents").add({
      id: eventId,
      fanId: fan.id,
      scriptId: script.id,
      variationId,
      usageType: "original",
      textSnapshot: "Warmer opening",
      usedAt: timestamp,
      note: null,
    });
    await legacy.table("flowSteps").add({
      id: stepId,
      flowId: flow.id,
      order: 0,
      scriptId: script.id,
      variationId,
      instruction: null,
    } satisfies SalesFlowStep & { variationId: string });

    legacy.close();

    database = new ChatterDeskDatabase(name);
    await database.open();

    const raw = await database.backendDB();
    expect(raw.objectStoreNames.contains("variations")).toBe(false);

    const event = await database.usageEvents.get(eventId);
    expect(event?.categoryId).toBe(category.id);
    expect(event?.categoryName).toBe(category.name);
    expect(event).not.toHaveProperty("variationId");

    const step = await database.flowSteps.get(stepId);
    expect(step).not.toHaveProperty("variationId");

    const scripts = await database.scripts
      .where("categoryId")
      .equals(category.id)
      .toArray();
    const byId = new Map(scripts.map((candidate) => [candidate.id, candidate]));
    expect(byId.get(olderScript.id)?.sortOrder).toBe(0);
    expect(byId.get(script.id)?.sortOrder).toBe(1);
  });

  it("backfills one-use markers when upgrading to version eight", async () => {
    const name = `chatter-desk-test-${crypto.randomUUID()}`;
    const legacy = new Dexie(name);
    legacy.version(7).stores(SCHEMA_V7);
    await legacy.open();

    const earlier = "2026-01-01T10:00:00.000Z";
    const later = "2026-01-02T10:00:00.000Z";
    await legacy.table("scripts").add({
      id: "scr_1",
      text: "Opening message",
      categoryId: null,
      tags: [],
      isFavorite: false,
      status: "active",
      sortOrder: 0,
      createdAt: earlier,
      updatedAt: earlier,
    });
    await legacy.table("fans").add({
      id: "fan_1",
      displayName: "NightOwl",
      note: null,
      status: "active",
      createdAt: earlier,
      updatedAt: earlier,
    });
    await legacy.table("usageEvents").bulkAdd([
      {
        id: "use_1",
        fanId: "fan_1",
        scriptId: "scr_1",
        categoryId: null,
        categoryName: null,
        usageType: "original",
        textSnapshot: "Opening message",
        usedAt: earlier,
        note: null,
      },
      {
        id: "use_2",
        fanId: "fan_1",
        scriptId: "scr_1",
        categoryId: null,
        categoryName: null,
        usageType: "original",
        textSnapshot: "Opening message",
        usedAt: later,
        note: null,
      },
    ]);
    legacy.close();

    database = new ChatterDeskDatabase(name);
    await database.open();

    expect(await database.scriptFanUses.count()).toBe(1);
    expect(await database.scriptFanUses.get("fan_1::scr_1")).toMatchObject({
      fanId: "fan_1",
      scriptId: "scr_1",
      firstUsedAt: earlier,
      lastUsedAt: later,
    });
  });
});
