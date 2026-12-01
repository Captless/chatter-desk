import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../../lib/db/database";
import { buildScriptLibrary, type ScriptListItem } from "../library";

export type { ScriptListItem } from "../library";

export type ScriptLibrary = {
  items: ScriptListItem[];
  totalScripts: number;
  activeCount: number;
  archivedCount: number;
  isLoading: boolean;
};

export function useScriptLibrary(
  query: string,
  categoryId: string | null,
  favoritesOnly: boolean,
  showArchived: boolean,
): ScriptLibrary {
  const data = useLiveQuery(async () => {
    const [scripts, categories] = await Promise.all([
      db.scripts.toArray(),
      db.categories.toArray(),
    ]);
    return { scripts, categories };
  }, []);

  return useMemo(() => {
    if (!data) {
      return {
        items: [],
        totalScripts: 0,
        activeCount: 0,
        archivedCount: 0,
        isLoading: true,
      };
    }

    return {
      ...buildScriptLibrary(data, { query, categoryId, favoritesOnly, showArchived }),
      isLoading: false,
    };
  }, [data, query, categoryId, favoritesOnly, showArchived]);
}
