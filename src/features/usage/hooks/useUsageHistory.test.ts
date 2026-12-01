import { beforeEach, describe, expect, it } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { db } from "../../../lib/db/database";
import type { UsageEvent } from "../../../lib/db/schema";
import { createFan } from "../../fans/services/fans-service";
import { createScript } from "../../scripts/services/scripts-service";
import { useFanHistory, useScriptHistory } from "./useUsageHistory";

beforeEach(async () => {
  await Promise.all([
    db.usageEvents.clear(),
    db.scripts.clear(),
    db.fans.clear(),
    db.categories.clear(),
  ]);
});

function event(
  id: string,
  fanId: string,
  scriptId: string | null,
  usedAt: string,
  category: { id: string; name: string } | null = null,
): UsageEvent {
  return {
    id,
    fanId,
    scriptId,
    categoryId: category?.id ?? null,
    categoryName: category?.name ?? null,
    usageType: scriptId ? "original" : "custom",
    textSnapshot: `Snapshot ${id}`,
    usedAt,
    note: null,
  };
}

describe("usage history queries", () => {
  it("returns script history newest first with fan context", async () => {
    const script = await createScript({
      text: "Base text.",
      categoryId: null,
      subcategory: null,
      tags: [],
    });
    const otherScript = await createScript({
      text: "Other text.",
      categoryId: null,
      subcategory: null,
      tags: [],
    });
    const fan = await createFan({ displayName: "NightOwl", note: null });
    const otherFan = await createFan({ displayName: "DayOwl", note: null });

    await db.usageEvents.bulkAdd([
      event("use_old", fan.id, script.id, "2026-01-01T10:00:00.000Z"),
      event("use_new", otherFan.id, script.id, "2026-01-03T10:00:00.000Z"),
      event("use_other", fan.id, otherScript.id, "2026-01-02T10:00:00.000Z"),
    ]);

    const { result } = renderHook(() => useScriptHistory(script.id));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.rows.map((row) => row.event.id)).toEqual(["use_new", "use_old"]);
    expect(result.current.rows[0]?.fan?.displayName).toBe("DayOwl");
    expect(result.current.rows[1]?.fan?.displayName).toBe("NightOwl");
    expect(result.current.rows[0]?.script).toBeNull();
  });

  it("returns fan history with current script context and category snapshots", async () => {
    const script = await createScript({
      text: "Base text.",
      categoryId: null,
      subcategory: null,
      tags: [],
    });
    const fan = await createFan({ displayName: "NightOwl", note: null });

    await db.usageEvents.bulkAdd([
      event("use_script", fan.id, script.id, "2026-01-01T10:00:00.000Z", {
        id: "cat_sales",
        name: "Sales",
      }),
      {
        ...event("use_custom", fan.id, null, "2026-01-02T10:00:00.000Z"),
        textSnapshot: "Custom exactly as sent.",
      },
    ]);

    const { result } = renderHook(() => useFanHistory(fan.id));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.fan?.displayName).toBe("NightOwl");
    expect(result.current.rows.map((row) => row.event.id)).toEqual([
      "use_custom",
      "use_script",
    ]);
    expect(result.current.rows[0]?.script).toBeNull();
    expect(result.current.rows[0]?.event.categoryName).toBeNull();
    expect(result.current.rows[1]?.script?.text).toBe("Base text.");
    expect(result.current.rows[1]?.event.categoryName).toBe("Sales");
  });

  it("stops exposing a fan whose id is cleared", async () => {
    const fan = await createFan({ displayName: "NightOwl", note: null });
    await db.usageEvents.add(event("use_one", fan.id, null, "2026-01-01T10:00:00.000Z"));

    const { result, rerender } = renderHook(
      ({ id }: { id: string | null }) => useFanHistory(id),
      { initialProps: { id: fan.id as string | null } },
    );

    await waitFor(() => expect(result.current.rows).toHaveLength(1));

    rerender({ id: null });
    await waitFor(() => expect(result.current.fan).toBeNull());
    expect(result.current.rows).toHaveLength(0);
  });
});
