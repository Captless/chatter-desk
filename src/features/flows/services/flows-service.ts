import { db } from "../../../lib/db/database";
import type { SalesFlow, SalesFlowStep } from "../../../lib/db/schema";
import { createId } from "../../../lib/ids";
import { nowIso } from "../../../lib/dates";
import { AppError } from "../../../lib/errors";
import { parseOrThrow } from "../../../lib/validation";
import { runStorage } from "../../../lib/storage";
import {
  flowInputSchema,
  flowStepInputSchema,
  type FlowInput,
  type FlowStepInput,
} from "../schemas";

async function requireFlow(id: string): Promise<SalesFlow> {
  const flow = await db.flows.get(id);
  if (!flow) throw new AppError("That sales flow no longer exists.");
  return flow;
}

function sortSteps(steps: SalesFlowStep[]): SalesFlowStep[] {
  return [...steps].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

async function assertStepReferences(
  scriptId: string,
  allowArchivedScript: boolean,
): Promise<void> {
  const script = await db.scripts.get(scriptId);
  if (!script) throw new AppError("That script no longer exists.");
  if (!allowArchivedScript && script.status === "archived") {
    throw new AppError("Restore the script before adding it to a flow.");
  }
}

export async function createFlow(input: FlowInput): Promise<SalesFlow> {
  const parsed = parseOrThrow(flowInputSchema, input);

  return runStorage(async () => {
    const timestamp = nowIso();
    const flow: SalesFlow = {
      id: createId("flw"),
      name: parsed.name,
      description: parsed.description,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await db.flows.add(flow);
    return flow;
  }, "Could not save the sales flow.");
}

export async function updateFlow(id: string, input: FlowInput): Promise<void> {
  const parsed = parseOrThrow(flowInputSchema, input);

  await runStorage(async () => {
    await requireFlow(id);
    await db.flows.update(id, {
      name: parsed.name,
      description: parsed.description,
      updatedAt: nowIso(),
    });
  }, "Could not update the sales flow.");
}

export async function setFlowArchived(id: string, archived: boolean): Promise<void> {
  await runStorage(async () => {
    await requireFlow(id);
    await db.flows.update(id, {
      status: archived ? "archived" : "active",
      updatedAt: nowIso(),
    });
  }, "Could not change the flow archive state.");
}

export async function addFlowStep(
  flowId: string,
  input: FlowStepInput,
): Promise<SalesFlowStep> {
  const parsed = parseOrThrow(flowStepInputSchema, input);

  return runStorage(
    () =>
      db.transaction("rw", db.flows, db.flowSteps, db.scripts, async () => {
        const flow = await requireFlow(flowId);
        if (flow.status === "archived") {
          throw new AppError("Restore the flow before adding steps.");
        }

        await assertStepReferences(parsed.scriptId, false);

        const existing = await db.flowSteps.where("flowId").equals(flowId).toArray();
        const order =
          existing.reduce((highest, step) => Math.max(highest, step.order), -1) + 1;

        const step: SalesFlowStep = {
          id: createId("stp"),
          flowId,
          order,
          scriptId: parsed.scriptId,
          instruction: parsed.instruction,
        };
        await db.flowSteps.add(step);
        await db.flows.update(flowId, { updatedAt: nowIso() });
        return step;
      }),
    "Could not add the step to this flow.",
  );
}

/**
 * Keeps an existing step's references intact even if the source was archived,
 * so instructions can still be corrected without silently changing the target.
 */
export async function updateFlowStep(id: string, input: FlowStepInput): Promise<void> {
  const parsed = parseOrThrow(flowStepInputSchema, input);

  await runStorage(
    () =>
      db.transaction("rw", db.flows, db.flowSteps, db.scripts, async () => {
        const step = await db.flowSteps.get(id);
        if (!step) throw new AppError("That flow step no longer exists.");

        const flow = await requireFlow(step.flowId);
        if (flow.status === "archived") {
          throw new AppError("Restore the flow before changing its steps.");
        }

        await assertStepReferences(parsed.scriptId, step.scriptId === parsed.scriptId);

        await db.flowSteps.update(id, {
          scriptId: parsed.scriptId,
          instruction: parsed.instruction,
        });
        await db.flows.update(flow.id, { updatedAt: nowIso() });
      }),
    "Could not update the flow step.",
  );
}

export async function removeFlowStep(id: string): Promise<void> {
  await runStorage(
    () =>
      db.transaction("rw", db.flows, db.flowSteps, async () => {
        const step = await db.flowSteps.get(id);
        if (!step) throw new AppError("That flow step no longer exists.");

        const flow = await requireFlow(step.flowId);
        if (flow.status === "archived") {
          throw new AppError("Restore the flow before removing its steps.");
        }

        await db.flowSteps.delete(id);

        const remaining = sortSteps(
          await db.flowSteps.where("flowId").equals(step.flowId).toArray(),
        );
        await db.flowSteps.bulkPut(
          remaining.map((remainingStep, index) => ({ ...remainingStep, order: index })),
        );
        await db.flows.update(step.flowId, { updatedAt: nowIso() });
      }),
    "Could not remove the flow step.",
  );
}

/** Swaps a step with its neighbour and rewrites contiguous orders. */
export async function deleteFlow(id: string): Promise<void> {
  await runStorage(
    () =>
      db.transaction("rw", db.flows, db.flowSteps, async () => {
        const flow = await db.flows.get(id);
        if (!flow) throw new AppError("That sales flow no longer exists.");

        await db.flowSteps.where("flowId").equals(id).delete();
        await db.flows.delete(id);
      }),
    "Could not delete the sales flow.",
  );
}

/** Swaps a step with its neighbour and rewrites contiguous orders. */
export async function moveFlowStep(id: string, direction: "up" | "down"): Promise<void> {
  await runStorage(
    () =>
      db.transaction("rw", db.flows, db.flowSteps, async () => {
        const step = await db.flowSteps.get(id);
        if (!step) throw new AppError("That flow step no longer exists.");

        const flow = await requireFlow(step.flowId);
        if (flow.status === "archived") {
          throw new AppError("Restore the flow before reordering its steps.");
        }

        const steps = sortSteps(
          await db.flowSteps.where("flowId").equals(step.flowId).toArray(),
        );
        const index = steps.findIndex((candidate) => candidate.id === id);
        const targetIndex = direction === "up" ? index - 1 : index + 1;

        if (index < 0 || targetIndex < 0 || targetIndex >= steps.length) return;

        const reordered = [...steps];
        const moved = reordered[index];
        const displaced = reordered[targetIndex];
        if (!moved || !displaced) return;
        reordered[index] = displaced;
        reordered[targetIndex] = moved;

        await db.flowSteps.bulkPut(
          reordered.map((candidate, position) => ({
            ...candidate,
            order: position,
          })),
        );
        await db.flows.update(step.flowId, { updatedAt: nowIso() });
      }),
    "Could not reorder the flow steps.",
  );
}
