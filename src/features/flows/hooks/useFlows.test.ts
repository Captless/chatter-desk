import { beforeEach, describe, expect, it } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { db } from "../../../lib/db/database";
import { createFan } from "../../fans/services/fans-service";
import {
  createScript,
  setScriptArchived,
  updateScript,
} from "../../scripts/services/scripts-service";
import { recordUsage } from "../../usage/services/usage-service";
import { addFlowStep, createFlow, setFlowArchived } from "../services/flows-service";
import { useFlowDetail, useFlowList } from "./useFlows";

beforeEach(async () => {
  await Promise.all([
    db.flowSteps.clear(),
    db.flows.clear(),
    db.usageEvents.clear(),
    db.scripts.clear(),
    db.fans.clear(),
  ]);
});

describe("sales flow queries", () => {
  it("resolves current text and marks archived references without changing history", async () => {
    const script = await createScript({
      text: "Version one.",
      categoryId: null,
      subcategory: null,
      tags: [],
    });
    const fan = await createFan({ displayName: "NightOwl", note: null });
    const flow = await createFlow({ name: "Reset", description: null });

    await addFlowStep(flow.id, {
      scriptId: script.id,
      instruction: "Wait for a reply.",
    });

    const usage = await recordUsage({
      fan: { kind: "existing", fanId: fan.id },
      usageType: "original",
      scriptId: script.id,
      text: "",
      note: null,
    });

    await updateScript(script.id, {
      text: "Version two.",
      categoryId: null,
      subcategory: null,
      tags: [],
    });
    await setScriptArchived(script.id, true);

    const { result } = renderHook(() => useFlowDetail(flow.id));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.flow?.name).toBe("Reset");
    expect(result.current.rows).toHaveLength(1);
    expect(result.current.rows[0]?.script?.text).toBe("Version two.");
    expect(result.current.rows[0]?.script?.status).toBe("archived");
    expect(result.current.rows[0]?.step.instruction).toBe("Wait for a reply.");

    const storedUsage = await db.usageEvents.get(usage.event.id);
    expect(storedUsage?.textSnapshot).toBe("Version one.");
  });

  it("keeps a missing reference visible as an unavailable step", async () => {
    const script = await createScript({
      text: "Will disappear.",
      categoryId: null,
      subcategory: null,
      tags: [],
    });
    const flow = await createFlow({ name: "Orphan check", description: null });
    await addFlowStep(flow.id, {
      scriptId: script.id,
      instruction: null,
    });

    // Simulate a dangling reference from old data; current UI never deletes scripts.
    await db.scripts.delete(script.id);

    const { result } = renderHook(() => useFlowDetail(flow.id));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.rows).toHaveLength(1);
    expect(result.current.rows[0]?.script).toBeNull();
    expect(result.current.rows[0]?.step.scriptId).toBe(script.id);
  });

  it("lists active flows by default and archived flows on request", async () => {
    const active = await createFlow({ name: "Active flow", description: null });
    const archived = await createFlow({ name: "Archived flow", description: null });
    await setFlowArchived(archived.id, true);

    const { result } = renderHook(
      ({ showArchived }: { showArchived: boolean }) => useFlowList(showArchived),
      { initialProps: { showArchived: false } },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.items.map((item) => item.flow.id)).toEqual([active.id]);
    expect(result.current.totalFlows).toBe(2);

    const archivedView = renderHook(() => useFlowList(true));
    await waitFor(() => expect(archivedView.result.current.isLoading).toBe(false));
    expect(archivedView.result.current.items.map((item) => item.flow.id)).toContain(
      archived.id,
    );
  });
});
