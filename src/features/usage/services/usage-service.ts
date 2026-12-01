import { db } from "../../../lib/db/database";
import type { Fan, UsageEvent } from "../../../lib/db/schema";
import { createId } from "../../../lib/ids";
import { nowIso } from "../../../lib/dates";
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

export type UsageFanInput = RecordUsageInput["fan"];

export type RecordUsageResult = {
  event: UsageEvent;
  fan: Fan;
};

function validateUsageRequest(input: {
  usageType: RecordUsageInput["usageType"];
  scriptId: string | null;
  text: string;
}): void {
  const text = input.text.trim();

  if (input.usageType === "original" && !input.scriptId) {
    throw new AppError("Choose a script for an original use.");
  }
  if (input.usageType === "edited" && !input.scriptId) {
    throw new AppError("Choose a script for an edited use.");
  }
  if (input.usageType !== "original" && !text) {
    throw new AppError("Enter the final text that was used.");
  }
}

/**
 * Records the same usage for one or more fans in a single transaction.
 * New fan aliases are created in the same transaction, so a failed record
 * never leaves orphan fans or partial usage events behind.
 */
export async function recordUsageForFans(
  input: RecordUsageForFansInput,
): Promise<RecordUsageResult[]> {
  const parsed = parseOrThrow(recordUsageForFansInputSchema, input);
  validateUsageRequest(parsed);

  return runStorage(
    () =>
      db.transaction("rw", db.fans, db.usageEvents, db.scripts, db.categories, async () => {
        const timestamp = nowIso();
        const allFans = await db.fans.toArray();
        const selectedFanIds = new Set<string>();
        const selectedNewNames = new Set<string>();
        const fans: Fan[] = [];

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
            fans.push(existing);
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
        }

        let snapshot = parsed.text.trim();
        let categoryId: string | null = null;
        let categoryName: string | null = null;

        if (parsed.scriptId) {
          const script = await db.scripts.get(parsed.scriptId);
          if (!script) throw new AppError("That script no longer exists.");
          if (script.status === "archived") {
            throw new AppError("Restore the script before recording a use.");
          }

          if (parsed.usageType === "original") snapshot = script.text;

          if (script.categoryId) {
            const category = await db.categories.get(script.categoryId);
            categoryId = category?.id ?? null;
            categoryName = category?.name ?? null;
          }
        }

        if (!snapshot.trim()) {
          throw new AppError("The text to record is empty.");
        }

        const events: UsageEvent[] = fans.map((fan) => ({
          id: createId("use"),
          fanId: fan.id,
          scriptId: parsed.scriptId,
          categoryId,
          categoryName,
          usageType: parsed.usageType,
          textSnapshot: snapshot,
          usedAt: timestamp,
          note: parsed.note,
        }));

        await db.usageEvents.bulkAdd(events);

        return events.map((event, index) => ({
          event,
          fan: fans[index]!,
        }));
      }),
    "Could not record the usage. Browser storage may be unavailable.",
  );
}

/** Creates one usage event. A new fan alias is created in the same transaction. */
export async function recordUsage(input: RecordUsageInput): Promise<RecordUsageResult> {
  parseOrThrow(recordUsageInputSchema, input);
  const results = await recordUsageForFans({ ...input, fans: [input.fan] });
  const result = results[0];

  if (!result) {
    throw new AppError("Could not record the usage.");
  }

  return result;
}

/** Deletes a single event; the fan and script are never touched. */
export async function deleteUsageEvent(id: string): Promise<void> {
  await runStorage(async () => {
    const event = await db.usageEvents.get(id);
    if (!event) throw new AppError("That usage record no longer exists.");
    await db.usageEvents.delete(id);
  }, "Could not delete the usage record.");
}
