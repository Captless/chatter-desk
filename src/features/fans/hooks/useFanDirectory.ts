import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../../lib/db/database";
import { buildFanDirectory, type FanListItem } from "../directory";

export function useFanDirectory(
  query: string,
  showArchived: boolean,
): {
  items: FanListItem[];
  totalFans: number;
  activeCount: number;
  archivedCount: number;
  isLoading: boolean;
} {
  const data = useLiveQuery(async () => {
    const [fans, usageEvents] = await Promise.all([
      db.fans.toArray(),
      db.usageEvents.toArray(),
    ]);
    return { fans, usageEvents };
  }, []);

  return useMemo(() => {
    if (!data) {
      return {
        items: [],
        totalFans: 0,
        activeCount: 0,
        archivedCount: 0,
        isLoading: true,
      };
    }

    return {
      items: buildFanDirectory(data.fans, data.usageEvents, { query, showArchived }),
      totalFans: data.fans.length,
      activeCount: data.fans.filter((fan) => fan.status === "active").length,
      archivedCount: data.fans.filter((fan) => fan.status === "archived").length,
      isLoading: false,
    };
  }, [data, query, showArchived]);
}
