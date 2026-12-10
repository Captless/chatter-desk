import { beforeEach, describe, expect, it } from "vitest";
import { Dexie } from "dexie";
import { db } from "../../lib/db/database";
import { createFan, setFanArchived } from "../fans/services/fans-service";
import {
  createCategory,
  createScript,
  setScriptArchived,
  updateScript,
} from "../scripts/services/scripts-service";
import { recordUsage } from "./services/usage-service";

beforeEach(async () => {
  await Promise.all([
    db.usageEvents.clear(),
    db.scriptFanUses.clear(),
    db.scripts.clear(),
    db.fans.clear(),
    db.categories.clear(),
  ]);
});

describe("essential two-way history workflow", () => {
  it("records base-script uses per fan and preserves exact snapshots", async () => {
    const category = await createCategory({ name: "Sales" });
    const script = await createScript({
      text: "Opening message.",
      categoryId: category.id,
      tags: ["warm"],
    });

    const fanA = await createFan({ displayName: "Fan A", note: null });
    const fanB = await createFan({ displayName: "Fan B", note: null });

    const a1 = await recordUsage({
      fan: { kind: "existing", fanId: fanA.id },
      usageType: "original",
      scriptId: script.id,
      text: "",
      note: null,
    });
    const b1 = await recordUsage({
      fan: { kind: "existing", fanId: fanB.id },
      usageType: "original",
      scriptId: script.id,
      text: "",
      note: null,
    });

    expect(a1.event.textSnapshot).toBe("Opening message.");
    expect(a1.event.categoryId).toBe(category.id);
    expect(a1.event.categoryName).toBe("Sales");
    expect(b1.event.textSnapshot).toBe("Opening message.");
    expect(b1.event.fanId).toBe(fanB.id);

    const scriptEvents = await db.usageEvents
      .where("[scriptId+usedAt]")
      .between([script.id, Dexie.minKey], [script.id, Dexie.maxKey])
      .toArray();
    expect(scriptEvents).toHaveLength(2);
    expect(new Set(scriptEvents.map((event) => event.fanId))).toEqual(
      new Set([fanA.id, fanB.id]),
    );

    const fanAEvents = await db.usageEvents
      .where("[fanId+usedAt]")
      .between([fanA.id, Dexie.minKey], [fanA.id, Dexie.maxKey])
      .toArray();
    expect(fanAEvents).toHaveLength(1);

    await updateScript(script.id, {
      text: "Rewritten opening.",
      categoryId: null,
      tags: ["warm"],
    });

    const afterEdits = await db.usageEvents.bulkGet([a1.event.id, b1.event.id]);
    expect(afterEdits.map((event) => event?.textSnapshot)).toEqual([
      "Opening message.",
      "Opening message.",
    ]);
    expect(afterEdits.map((event) => event?.categoryName)).toEqual(["Sales", "Sales"]);

    await setScriptArchived(script.id, true);
    await setFanArchived(fanA.id, true);

    const archivedFanEvents = await db.usageEvents
      .where("[fanId+usedAt]")
      .between([fanA.id, Dexie.minKey], [fanA.id, Dexie.maxKey])
      .toArray();
    const [archivedFan, archivedScript] = await Promise.all([
      db.fans.get(fanA.id),
      db.scripts.get(script.id),
    ]);
    expect(archivedFanEvents).toHaveLength(1);
    expect(archivedFan?.status).toBe("archived");
    expect(archivedScript?.status).toBe("archived");
  });
});
