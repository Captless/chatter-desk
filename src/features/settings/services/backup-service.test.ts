import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../../lib/db/database";
import {
  BACKUP_TABLES,
  countAllTables,
  exportBackup,
  importBackup,
  parseBackup,
} from "./backup-service";

const timestamp = "2026-01-01T12:00:00.000Z";

async function clearAll() {
  await Promise.all(BACKUP_TABLES.map((table) => db.table(table).clear()));
}

async function seed() {
  await db.scripts.add({
    id: "scr_1",
    text: "Backup me",
    categoryId: "cat_1",
    tags: ["warm"],
    isFavorite: true,
    status: "active",
    sortOrder: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  await db.categories.add({
    id: "cat_1",
    name: "Warm",
    sortOrder: 0,
    status: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  await db.fans.add({
    id: "fan_1",
    displayName: "Fan",
    note: null,
    status: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  await db.usageEvents.add({
    id: "use_1",
    fanId: "fan_1",
    scriptId: "scr_1",
    categoryId: "cat_1",
    categoryName: "Warm",
    usageType: "original",
    textSnapshot: "Backup me",
    usedAt: timestamp,
    note: null,
  });
  await db.flows.add({
    id: "flw_1",
    name: "Flow",
    description: null,
    status: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  await db.flowSteps.add({
    id: "stp_1",
    flowId: "flw_1",
    order: 0,
    scriptId: "scr_1",
    instruction: "Wait",
  });
  await db.scriptFanUses.add({
    id: "fan_1::scr_1",
    fanId: "fan_1",
    scriptId: "scr_1",
    firstUsedAt: timestamp,
    lastUsedAt: timestamp,
  });
  await db.emojiPins.add({ id: "emo_1", emoji: "🔥", sortOrder: 0, createdAt: timestamp });
}

describe("backup service", () => {
  beforeEach(async () => {
    await clearAll();
  });

  it("exports and restores every table", async () => {
    await seed();
    const backup = await exportBackup();
    expect(await countAllTables()).toEqual({
      scripts: 1,
      categories: 1,
      fans: 1,
      usageEvents: 1,
      scriptFanUses: 1,
      flows: 1,
      flowSteps: 1,
      emojiPins: 1,
    });

    await clearAll();
    expect(await countAllTables()).toEqual({
      scripts: 0,
      categories: 0,
      fans: 0,
      usageEvents: 0,
      scriptFanUses: 0,
      flows: 0,
      flowSteps: 0,
      emojiPins: 0,
    });

    await importBackup(backup);
    expect(await db.scripts.get("scr_1")).toMatchObject({ text: "Backup me", tags: ["warm"] });
    expect(await db.usageEvents.get("use_1")).toMatchObject({ textSnapshot: "Backup me" });
    expect(await db.emojiPins.get("emo_1")).toMatchObject({ emoji: "🔥" });
    expect(await countAllTables()).toEqual({
      scripts: 1,
      categories: 1,
      fans: 1,
      usageEvents: 1,
      scriptFanUses: 1,
      flows: 1,
      flowSteps: 1,
      emojiPins: 1,
    });
  });

  it("rejects malformed JSON", () => {
    expect(() => parseBackup("{not json")).toThrow(/not valid JSON/i);
  });

  it("rejects unsupported backup files", () => {
    expect(() => parseBackup(JSON.stringify({ format: "other", version: 1, data: {} }))).toThrow(
      /not a supported/i,
    );
  });

  it("accepts version-one backups without the one-use table", () => {
    const data = Object.fromEntries(
      BACKUP_TABLES.filter((table) => table !== "scriptFanUses").map((table) => [
        table,
        [] as Array<Record<string, unknown>>,
      ]),
    );
    const file = {
      format: "chatter-desk-backup",
      version: 1,
      exportedAt: timestamp,
      data,
    };

    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.version).toBe(2);
    expect(parsed.data.scriptFanUses).toEqual([]);
  });

  it("rejects incomplete table data", () => {
    const data = Object.fromEntries(
      BACKUP_TABLES.map((table) => [table, [] as Array<Record<string, unknown>>]),
    ) as Record<(typeof BACKUP_TABLES)[number], Array<Record<string, unknown>>>;
    data.scripts = [{ id: "" }];

    const file = {
      format: "chatter-desk-backup",
      version: 1,
      exportedAt: timestamp,
      data,
    };

    expect(() => parseBackup(JSON.stringify(file))).toThrow(/incomplete or damaged/i);
  });
});
