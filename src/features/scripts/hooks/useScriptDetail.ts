import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../../lib/db/database";
import type { Category, Script } from "../../../lib/db/schema";

export type ScriptDetail = {
  script: Script | null;
  category: Category | null;
  isLoading: boolean;
};

export function useScriptDetail(scriptId: string | null): ScriptDetail {
  const data = useLiveQuery(async () => {
    if (!scriptId) {
      return { script: null, category: null };
    }

    const script = await db.scripts.get(scriptId);
    if (!script) {
      return { script: null, category: null };
    }

    const category = script.categoryId
      ? await db.categories.get(script.categoryId)
      : undefined;

    return { script, category: category ?? null };
  }, [scriptId]);

  return {
    script: data?.script ?? null,
    category: data?.category ?? null,
    isLoading: data === undefined,
  };
}
