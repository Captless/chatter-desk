import Dexie, { type Table } from "dexie";
import type {
  Category,
  EmojiPin,
  Fan,
  SalesFlow,
  SalesFlowStep,
  Script,
  ScriptFanUse,
  UsageEvent,
} from "./schema";
import type {
  SyncOpRecord,
  SyncSession,
  SyncShadowRecord,
} from "../../features/sync/services/sync-types";
import {
  DB_NAME,
  SCHEMA_V1,
  SCHEMA_V2,
  SCHEMA_V3,
  SCHEMA_V4,
  SCHEMA_V5,
  SCHEMA_V6,
  SCHEMA_V7,
  SCHEMA_V8,
  SCHEMA_V9,
} from "./migrations";

export class ChatterDeskDatabase extends Dexie {
  scripts!: Table<Script, string>;
  categories!: Table<Category, string>;
  fans!: Table<Fan, string>;
  usageEvents!: Table<UsageEvent, string>;
  scriptFanUses!: Table<ScriptFanUse, string>;
  flows!: Table<SalesFlow, string>;
  flowSteps!: Table<SalesFlowStep, string>;
  emojiPins!: Table<EmojiPin, string>;
  syncState!: Table<SyncSession, string>;
  syncShadow!: Table<SyncShadowRecord, string>;
  syncOps!: Table<SyncOpRecord, string>;

  constructor(name = DB_NAME) {
    super(name);

    this.version(1).stores(SCHEMA_V1);

    this.version(2)
      .stores(SCHEMA_V2)
      .upgrade(async (transaction) => {
        const [scripts, categories] = await Promise.all([
          transaction.table<Script, string>("scripts").toArray(),
          transaction.table<Category, string>("categories").toArray(),
        ]);
        const scriptById = new Map(scripts.map((script) => [script.id, script]));
        const categoryById = new Map(categories.map((category) => [category.id, category]));

        // Existing usage keeps its exact text. Category is backfilled from the
        // script's current category as a best effort for pre-snapshot records.
        await transaction
          .table("usageEvents")
          .toCollection()
          .modify((event) => {
            const script = event.scriptId ? scriptById.get(event.scriptId) : undefined;
            const category = script?.categoryId
              ? categoryById.get(script.categoryId)
              : undefined;
            event.categoryId = category?.id ?? null;
            event.categoryName = category?.name ?? null;
            delete event.variationId;
          });

        await transaction
          .table("flowSteps")
          .toCollection()
          .modify((step) => {
            delete step.variationId;
          });
      });

    this.version(3)
      .stores(SCHEMA_V3)
      .upgrade(async (transaction) => {
        const table = transaction.table<Script & { sortOrder?: number }, string>("scripts");
        const scripts = await table.toArray();
        const groups = new Map<string, Array<Script & { sortOrder?: number }>>();

        for (const script of scripts) {
          const key = script.categoryId ?? "";
          const group = groups.get(key);
          if (group) group.push(script);
          else groups.set(key, [script]);
        }

        for (const group of groups.values()) {
          group.sort(
            (a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id),
          );
          await Promise.all(
            group.map((script, index) => table.update(script.id, { sortOrder: index })),
          );
        }
      });

    this.version(4)
      .stores(SCHEMA_V4)
      .upgrade(async (transaction) => {
        await transaction
          .table<Omit<Script, "sortOrder"> & { sortOrder?: number }, string>("scripts")
          .toCollection()
          .modify((script) => {
            delete script.sortOrder;
          });
      });

    this.version(5)
      .stores(SCHEMA_V5)
      .upgrade(async (transaction) => {
        const table = transaction.table<
          Omit<Script, "sortOrder"> & { sortOrder?: number },
          string
        >("scripts");
        const scripts = await table.toArray();
        const groups = new Map<
          string,
          Array<Omit<Script, "sortOrder"> & { sortOrder?: number }>
        >();

        for (const script of scripts) {
          const key = script.categoryId ?? "";
          const group = groups.get(key);
          if (group) group.push(script);
          else groups.set(key, [script]);
        }

        for (const group of groups.values()) {
          group.sort(
            (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
          );
          await Promise.all(
            group.map((script, index) => table.update(script.id, { sortOrder: index })),
          );
        }
      });

    this.version(6).stores(SCHEMA_V6);

    this.version(7)
      .stores(SCHEMA_V7)
      .upgrade(async (transaction) => {
        await transaction
          .table<Script & { subcategory?: string | null }, string>("scripts")
          .toCollection()
          .modify((script) => {
            delete script.subcategory;
          });
      });

    this.version(8)
      .stores(SCHEMA_V8)
      .upgrade(async (transaction) => {
        const events = await transaction.table<UsageEvent, string>("usageEvents").toArray();
        const pairs = new Map<string, ScriptFanUse>();

        for (const event of events) {
          if (!event.scriptId) continue;
          const id = `${event.fanId}::${event.scriptId}`;
          const existing = pairs.get(id);
          if (existing) {
            if (event.usedAt < existing.firstUsedAt) existing.firstUsedAt = event.usedAt;
            if (event.usedAt > existing.lastUsedAt) existing.lastUsedAt = event.usedAt;
            continue;
          }
          pairs.set(id, {
            id,
            fanId: event.fanId,
            scriptId: event.scriptId,
            firstUsedAt: event.usedAt,
            lastUsedAt: event.usedAt,
          });
        }

        if (pairs.size > 0) {
          await transaction
            .table<ScriptFanUse, string>("scriptFanUses")
            .bulkPut([...pairs.values()]);
        }
      });

    this.version(9).stores(SCHEMA_V9);
  }
}

export const db = new ChatterDeskDatabase();
