import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../../lib/db/database";
import { createScript, setScriptArchived } from "../../scripts/services/scripts-service";
import {
  addFlowStep,
  createFlow,
  moveFlowStep,
  removeFlowStep,
  setFlowArchived,
  updateFlow,
  updateFlowStep,
} from "./flows-service";

beforeEach(async () => {
  await Promise.all([db.flowSteps.clear(), db.flows.clear(), db.scripts.clear()]);
});

async function seedScript(text: string) {
  return createScript({ text, categoryId: null, subcategory: null, tags: [] });
}

async function seedFlow(name = "New subscriber reset") {
  return createFlow({ name, description: "A short manual sequence." });
}

describe("sales flow service", () => {
  it("creates, updates, and archives a flow without touching its steps", async () => {
    const flow = await seedFlow();
    expect(flow.status).toBe("active");

    await updateFlow(flow.id, { name: "Revised reset", description: null });
    const updated = await db.flows.get(flow.id);
    expect(updated?.name).toBe("Revised reset");
    expect(updated?.description).toBeNull();

    await setFlowArchived(flow.id, true);
    expect((await db.flows.get(flow.id))?.status).toBe("archived");
  });

  it("stores references only, never a copy of script text", async () => {
    const script = await seedScript("Hey, are you still around?");
    const flow = await seedFlow();
    const step = await addFlowStep(flow.id, {
      scriptId: script.id,
      instruction: "Only send after a quiet day.",
    });

    const stored = await db.flowSteps.get(step.id);
    expect(stored && Object.keys(stored).sort()).toEqual([
      "flowId",
      "id",
      "instruction",
      "order",
      "scriptId",
    ]);
    expect(stored?.scriptId).toBe(script.id);
  });

  it("rejects archived flows and archived scripts", async () => {
    const flow = await seedFlow();
    const archivedFlow = await seedFlow("Archived flow");
    await setFlowArchived(archivedFlow.id, true);

    const script = await seedScript("Base text.");
    const archivedScript = await seedScript("Archived base.");
    await setScriptArchived(archivedScript.id, true);

    await expect(
      addFlowStep(archivedFlow.id, {
        scriptId: script.id,
        instruction: null,
      }),
    ).rejects.toThrow("Restore the flow");

    await expect(
      addFlowStep(flow.id, {
        scriptId: archivedScript.id,
        instruction: null,
      }),
    ).rejects.toThrow("Restore the script");
  });

  it("reorders steps to contiguous positions and keeps boundary moves stable", async () => {
    const scriptA = await seedScript("Step A.");
    const scriptB = await seedScript("Step B.");
    const scriptC = await seedScript("Step C.");
    const flow = await seedFlow();

    const a = await addFlowStep(flow.id, {
      scriptId: scriptA.id,
      instruction: null,
    });
    const b = await addFlowStep(flow.id, {
      scriptId: scriptB.id,
      instruction: null,
    });
    const c = await addFlowStep(flow.id, {
      scriptId: scriptC.id,
      instruction: null,
    });

    await moveFlowStep(a.id, "up");
    let steps = await db.flowSteps.where("flowId").equals(flow.id).sortBy("order");
    expect(steps.map((step) => step.id)).toEqual([a.id, b.id, c.id]);

    await moveFlowStep(c.id, "up");
    steps = await db.flowSteps.where("flowId").equals(flow.id).sortBy("order");
    expect(steps.map((step) => step.id)).toEqual([a.id, c.id, b.id]);
    expect(steps.map((step) => step.order)).toEqual([0, 1, 2]);

    await moveFlowStep(c.id, "down");
    steps = await db.flowSteps.where("flowId").equals(flow.id).sortBy("order");
    expect(steps.map((step) => step.id)).toEqual([a.id, b.id, c.id]);
  });

  it("renumbers steps after removal", async () => {
    const scriptA = await seedScript("Step A.");
    const scriptB = await seedScript("Step B.");
    const flow = await seedFlow();

    const a = await addFlowStep(flow.id, {
      scriptId: scriptA.id,
      instruction: null,
    });
    const b = await addFlowStep(flow.id, {
      scriptId: scriptB.id,
      instruction: null,
    });

    await removeFlowStep(a.id);
    const steps = await db.flowSteps.where("flowId").equals(flow.id).sortBy("order");
    expect(steps).toHaveLength(1);
    expect(steps[0]?.id).toBe(b.id);
    expect(steps[0]?.order).toBe(0);
  });

  it("allows correcting an instruction while keeping an archived reference", async () => {
    const script = await seedScript("Base text.");
    const flow = await seedFlow();
    const step = await addFlowStep(flow.id, {
      scriptId: script.id,
      instruction: null,
    });

    await setScriptArchived(script.id, true);

    await updateFlowStep(step.id, {
      scriptId: script.id,
      instruction: "Still safe to reference.",
    });

    const stored = await db.flowSteps.get(step.id);
    expect(stored?.instruction).toBe("Still safe to reference.");
    expect(stored?.scriptId).toBe(script.id);
  });

  it("rejects pointing an existing step at newly archived sources", async () => {
    const script = await seedScript("Active base.");
    const other = await seedScript("Will be archived.");
    const flow = await seedFlow();
    const step = await addFlowStep(flow.id, {
      scriptId: script.id,
      instruction: null,
    });
    await setScriptArchived(other.id, true);

    await expect(
      updateFlowStep(step.id, {
        scriptId: other.id,
        instruction: null,
      }),
    ).rejects.toThrow("Restore the script");

    const stored = await db.flowSteps.get(step.id);
    expect(stored?.scriptId).toBe(script.id);
  });

  it("rejects removing steps from an archived flow", async () => {
    const script = await seedScript("Base text.");
    const flow = await seedFlow();
    const step = await addFlowStep(flow.id, {
      scriptId: script.id,
      instruction: null,
    });

    await setFlowArchived(flow.id, true);

    await expect(removeFlowStep(step.id)).rejects.toThrow("Restore the flow");
    expect(await db.flowSteps.get(step.id)).toBeDefined();
  });
});
