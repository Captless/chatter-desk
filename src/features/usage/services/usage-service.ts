import { db } from "../../../lib/db/database";
import type { Fan, ScriptFanUse, UsageEvent } from "../../../lib/db/schema";
import { createId } from "../../../lib/ids";
import { formatDateTime, nowIso } from "../../../lib/dates";
import { AppError } from "../../../lib/errors";

import { parseOrThrow } from "../../../lib/validation";
import { runStorage } from "../../../lib/storage";
import { normalizeForSearch } from "../../../lib/text";
import {
  recordUsageForFansInputSchema,
  recordUsageInputSchema,
  type RecordUsageForFansInput,
  type RecordUsageInput,
} from "../schemas";

export type RecordUsageResult = {
  event: UsageEvent;
  fan: Fan;
};

export type SkippedUsageFan = {
  fan: Fan;
  usedAt: string;
};

export type RecordUsageForFansResult = {
  recorded: RecordUsageResult[];
  skipped: SkippedUsageFan[];
};

export function scriptFanUseKey(fanId: string, scriptId: string): string {
  return `${fanId}::${scriptId}`;
}

/**
 * Records the same usage for one or more fans in a single transaction.
 * Fans that already have this script are skipped and reported back, and every
 * recorded pair gets a permanent marker that outlives the usage event.
 * New fan aliases are created in the same transaction, so a failed record
 * never leaves orphan fans or partial usage events behind.
 */
export async function recordUsageForFans(
  input: RecordUsageForFansInput,
): Promise<RecordUsageForFansResult> {
  const parsed = parseOrThrow(recordUsageForFansInputSchema, input);

  return runStorage(
    () =>
      db.transaction(
        "rw",
        db.fans,
        db.usageEvents,
        db.scripts,
        db.categories,
        db.scriptFanUses,
        async () => {
          const timestamp = nowIso();
          const skipped: SkippedUsageFan[] = [];

          const script = await db.scripts.get(parsed.scriptId);
          if (!script) throw new AppError("That script no longer exists.");
          if (script.status === "archived") {
            throw new AppError("Restore the script before recording a use.");
          }

          const snapshot = script.text;
          let categoryId: string | null = null;
          let categoryName: string | null = null;

          if (script.categoryId) {
            const category = await db.categories.get(script.categoryId);
            categoryId = category?.id ?? null;
            categoryName = category?.name ?? null;
          }

          if (!snapshot.trim()) {
            throw new AppError("The text to record is empty.");
          }

          const allFans = await db.fans.toArray();
          const selectedFanIds = new Set<string>();
          const selectedNewNames = new Set<string>();
          const fans: Fan[] = [];
          const markers: ScriptFanUse[] = [];

          for (const fanInput of parsed.fans) {
            if (fanInput.kind === "existing") {
              if (selectedFanIds.has(fanInput.fanId)) {
                throw new AppError("Remove the duplicate fan selection.");
              }

              const existing = await db.fans.get(fanInput.fanId);
              if (!existing) throw new AppError("That fan record no longer exists.");
              if (existing.status === "archived") {
                throw new AppError("Restore the fan before recording a use.");
              }
              selectedFanIds.add(existing.id);

              const used = await db.scriptFanUses.get(
                scriptFanUseKey(existing.id, script.id),
              );
              if (used) {
                skipped.push({ fan: existing, usedAt: used.lastUsedAt });
                continue;
              }

              fans.push(existing);
              markers.push({
                id: scriptFanUseKey(existing.id, script.id),
                fanId: existing.id,
                scriptId: script.id,
                firstUsedAt: timestamp,
                lastUsedAt: timestamp,
              });
              continue;
            }

            const displayName = fanInput.displayName;
            const nameKey = normalizeForSearch(displayName);
            if (selectedNewNames.has(nameKey)) {
              throw new AppError("Remove the duplicate fan selection.");
            }

            const duplicate = allFans.find(
              (candidate) => normalizeForSearch(candidate.displayName) === nameKey,
            );
            if (duplicate) {
              throw new AppError(
                duplicate.status === "archived"
                  ? "A fan with that alias is archived. Restore them first, or choose a different alias."
                  : "A fan with that alias already exists. Select them from the list instead.",
              );
            }

            selectedNewNames.add(nameKey);

            const fan: Fan = {
              id: createId("fan"),
              displayName,
              note: null,
              status: "active",
              createdAt: timestamp,
              updatedAt: timestamp,
            };
            await db.fans.add(fan);
            allFans.push(fan);
            fans.push(fan);
            markers.push({
              id: scriptFanUseKey(fan.id, script.id),
              fanId: fan.id,
              scriptId: script.id,
              firstUsedAt: timestamp,
              lastUsedAt: timestamp,
            });
          }

          if (fans.length === 0) {
            const first = skipped[0];
            throw new AppError(
              first
                ? `Already recorded for ${first.fan.displayName} on ${formatDateTime(first.usedAt)}.`
                : "Nothing to record.",
            );
          }

          const events: UsageEvent[] = fans.map((fan) => ({
            id: createId("use"),
            fanId: fan.id,
            scriptId: script.id,
            categoryId,
            categoryName,
            usageType: parsed.usageType,
            textSnapshot: snapshot,
            usedAt: timestamp,
            note: parsed.note,
          }));

          await db.usageEvents.bulkAdd(events);
          await db.scriptFanUses.bulkPut(markers);

          return {
            recorded: events.map((event, index) => ({
              event,
              fan: fans[index]!,
            })),
            skipped,
          };
        },
      ),
    "Could not record the usage. Browser storage may be unavailable.",
  );
}

/** Creates one usage event. A new fan alias is created in the same transaction. */
export async function recordUsage(input: RecordUsageInput): Promise<RecordUsageResult> {
  parseOrThrow(recordUsageInputSchema, input);
  const result = (await recordUsageForFans({ ...input, fans: [input.fan] })).recorded[0];

  if (!result) {
    throw new AppError("Could not record the usage.");
  }

  return result;
}

/** Deletes a single event; the fan, script, and one-use marker are never touched. */
export async function deleteUsageEvent(id: string): Promise<void> {
  await runStorage(async () => {
    const event = await db.usageEvents.get(id);
    if (!event) throw new AppError("That usage record no longer exists.");
    await db.usageEvents.delete(id);
  }, "Could not delete the usage record.");
}
