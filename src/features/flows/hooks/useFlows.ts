import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../../lib/db/database";
import type { SalesFlow, SalesFlowStep, Script } from "../../../lib/db/schema";

export type FlowListItem = {
  flow: SalesFlow;
  stepCount: number;
};

export type FlowStepRow = {
  step: SalesFlowStep;
  script: Script | null;
};

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

export function useFlowList(showArchived: boolean): {
  items: FlowListItem[];
  totalFlows: number;
  isLoading: boolean;
} {
  const data = useLiveQuery(async () => {
    const [flows, steps] = await Promise.all([db.flows.toArray(), db.flowSteps.toArray()]);
    return { flows, steps };
  }, []);

  if (!data) {
    return { items: [], totalFlows: 0, isLoading: true };
  }

  const counts = new Map<string, number>();
  for (const step of data.steps) {
    counts.set(step.flowId, (counts.get(step.flowId) ?? 0) + 1);
  }

  const visible = data.flows
    .filter((flow) => showArchived || flow.status === "active")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));

  return {
    items: visible.map((flow) => ({ flow, stepCount: counts.get(flow.id) ?? 0 })),
    totalFlows: data.flows.length,
    isLoading: false,
  };
}

/**
 * A flow with its steps resolved against the current library. Archived or
 * missing sources stay visible so the guide never silently loses a step.
 */
export function useFlowDetail(flowId: string | null): {
  flow: SalesFlow | null;
  rows: FlowStepRow[];
  isLoading: boolean;
} {
  const data = useLiveQuery(async () => {
    if (!flowId) return { flow: null, rows: [] };

    const flow = await db.flows.get(flowId);
    if (!flow) return { flow: null, rows: [] };

    const steps = await db.flowSteps.where("flowId").equals(flowId).toArray();
    steps.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));

    const scriptIds = unique(steps.map((step) => step.scriptId));
    const scripts = scriptIds.length > 0 ? await db.scripts.bulkGet(scriptIds) : [];
    const scriptById = new Map(
      scripts
        .filter((script): script is Script => Boolean(script))
        .map((script) => [script.id, script]),
    );

    const rows = steps.map<FlowStepRow>((step) => ({
      step,
      script: scriptById.get(step.scriptId) ?? null,
    }));

    return { flow, rows };
  }, [flowId]);

  return {
    flow: data?.flow ?? null,
    rows: data?.rows ?? [],
    isLoading: data === undefined,
  };
}
