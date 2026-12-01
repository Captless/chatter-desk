import type { Fan, UsageEvent } from "../../lib/db/schema";
import { containsSearch, normalizeForSearch } from "../../lib/text";

export type FanListItem = {
  fan: Fan;
  usageCount: number;
  lastUsedAt: string | null;
};

export type FanDirectoryFilters = {
  query: string;
  showArchived: boolean;
};

export function buildFanDirectory(
  fans: Fan[],
  usageEvents: UsageEvent[],
  filters: FanDirectoryFilters,
): FanListItem[] {
  const { query, showArchived } = filters;
  const needle = normalizeForSearch(query);

  const stats = new Map<string, { count: number; lastUsedAt: string | null }>();
  for (const event of usageEvents) {
    const current = stats.get(event.fanId);
    if (current) {
      current.count += 1;
      if (!current.lastUsedAt || event.usedAt > current.lastUsedAt) {
        current.lastUsedAt = event.usedAt;
      }
    } else {
      stats.set(event.fanId, { count: 1, lastUsedAt: event.usedAt });
    }
  }

  const items: FanListItem[] = [];

  for (const fan of fans) {
    const isArchived = fan.status === "archived";
    if (isArchived !== showArchived) continue;
    if (needle && !containsSearch(fan.displayName, needle)) continue;

    const stat = stats.get(fan.id);
    items.push({
      fan,
      usageCount: stat?.count ?? 0,
      lastUsedAt: stat?.lastUsedAt ?? null,
    });
  }

  items.sort((a, b) => {
    const byName = a.fan.displayName.localeCompare(b.fan.displayName, undefined, {
      sensitivity: "base",
    });
    if (byName !== 0) return byName;
    return a.fan.id.localeCompare(b.fan.id);
  });

  return items;
}
