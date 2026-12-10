import { db } from "../../../lib/db/database";
import type { Fan } from "../../../lib/db/schema";
import { createId } from "../../../lib/ids";
import { nowIso } from "../../../lib/dates";
import { AppError } from "../../../lib/errors";
import { parseOrThrow } from "../../../lib/validation";
import { runStorage } from "../../../lib/storage";
import { fanInputSchema, type FanInput } from "../schemas";

async function requireFan(id: string): Promise<Fan> {
  const fan = await db.fans.get(id);
  if (!fan) throw new AppError("That fan record no longer exists.");
  return fan;
}

export async function createFan(input: FanInput): Promise<Fan> {
  const parsed = parseOrThrow(fanInputSchema, input);

  return runStorage(async () => {
    const timestamp = nowIso();
    const fan: Fan = {
      id: createId("fan"),
      displayName: parsed.displayName,
      note: parsed.note,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await db.fans.add(fan);
    return fan;
  }, "Could not save the fan record.");
}

export async function updateFan(id: string, input: FanInput): Promise<void> {
  const parsed = parseOrThrow(fanInputSchema, input);

  await runStorage(async () => {
    await requireFan(id);
    await db.fans.update(id, {
      displayName: parsed.displayName,
      note: parsed.note,
      updatedAt: nowIso(),
    });
  }, "Could not update the fan record.");
}

export async function setFanArchived(id: string, archived: boolean): Promise<void> {
  await runStorage(async () => {
    await requireFan(id);
    await db.fans.update(id, {
      status: archived ? "archived" : "active",
      updatedAt: nowIso(),
    });
  }, "Could not change the fan archive state.");
}

/** Removes the fan record only; usage events keep their text snapshot. */
export async function deleteFan(id: string): Promise<void> {
  await runStorage(
    () =>
      db.transaction("rw", db.fans, db.scriptFanUses, async () => {
        await requireFan(id);
        await db.scriptFanUses.where("fanId").equals(id).delete();
        await db.fans.delete(id);
      }),
    "Could not delete the fan record.",
  );
}
