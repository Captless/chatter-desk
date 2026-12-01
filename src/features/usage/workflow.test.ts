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
      subcategory: null,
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
    const a2 = await recordUsage({
      fan: { kind: "existing", fanId: fanA.id },
      usageType: "edited",
      scriptId: script.id,
      text: "  Final edited wording.  ",
      note: "After a quiet day.",
    });
    await recordUsage({
      fan: { kind: "existing", fanId: fanB.id },
      usageType: "original",
      scriptId: script.id,
      text: "",
      note: null,
    });
    const custom = await recordUsage({
      fan: { kind: "existing", fanId: fanA.id },
      usageType: "custom",
      scriptId: null,
      text: "  A one-off message.  ",
      note: null,
    });

    expect(a1.event.textSnapshot).toBe("Opening message.");
    expect(a1.event.categoryId).toBe(category.id);
    expect(a1.event.categoryName).toBe("Sales");
    expect(a2.event.textSnapshot).toBe("Final edited wording.");
    expect(a2.event.note).toBe("After a quiet day.");
    expect(custom.event.textSnapshot).toBe("A one-off message.");
    expect(custom.event.scriptId).toBeNull();
    expect(custom.event.categoryId).toBeNull();

    const scriptEvents = await db.usageEvents
      .where("[scriptId+usedAt]")
      .between([script.id, Dexie.minKey], [script.id, Dexie.maxKey])
      .toArray();
    expect(scriptEvents).toHaveLength(3);
    expect(new Set(scriptEvents.map((event) => event.fanId))).toEqual(
      new Set([fanA.id, fanB.id]),
    );

    const fanAEvents = await db.usageEvents
      .where("[fanId+usedAt]")
      .between([fanA.id, Dexie.minKey], [fanA.id, Dexie.maxKey])
      .toArray();
    expect(fanAEvents).toHaveLength(3);

    await updateScript(script.id, {
      text: "Rewritten opening.",
      categoryId: null,
      subcategory: null,
      tags: ["warm"],
    });

    const afterEdits = await db.usageEvents.bulkGet([
      a1.event.id,
      a2.event.id,
      custom.event.id,
    ]);
    expect(afterEdits.map((event) => event?.textSnapshot)).toEqual([
      "Opening message.",
      "Final edited wording.",
      "A one-off message.",
    ]);
    expect(afterEdits.map((event) => event?.categoryName)).toEqual([
      "Sales",
      "Sales",
      null,
    ]);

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
    expect(archivedFanEvents).toHaveLength(3);
    expect(archivedFan?.status).toBe("archived");
    expect(archivedScript?.status).toBe("archived");
  });
});
