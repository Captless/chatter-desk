import { useLiveQuery } from "dexie-react-hooks";
import { Dexie } from "dexie";
import { db } from "../../../lib/db/database";
import type { Fan, Script, ScriptFanUse, UsageEvent } from "../../../lib/db/schema";

export type UsageHistoryRow = {
  event: UsageEvent;
  fan: Fan | null;
  script: Script | null;
};

function unique(values: Array<string | null>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))];
}

/** Permanent one-use markers for fan/script pairs. */
export function useRecordedScriptUses(): ScriptFanUse[] {
  const rows = useLiveQuery(() => db.scriptFanUses.toArray(), []);
  return rows ?? [];
}

/** All events recorded against one script, newest first. */
export function useScriptHistory(scriptId: string | null): {
  rows: UsageHistoryRow[];
  isLoading: boolean;
} {
  const rows = useLiveQuery(async () => {
    if (!scriptId) return [];

    const events = await db.usageEvents
      .where("[scriptId+usedAt]")
      .between([scriptId, Dexie.minKey], [scriptId, Dexie.maxKey])
      .reverse()
      .toArray();

    const fanIds = unique(events.map((event) => event.fanId));
    const fans = await db.fans.bulkGet(fanIds);
    const fanById = new Map(
      fans.filter((fan): fan is Fan => Boolean(fan)).map((fan) => [fan.id, fan]),
    );

    return events.map<UsageHistoryRow>((event) => ({
      event,
      fan: fanById.get(event.fanId) ?? null,
      script: null,
    }));
  }, [scriptId]);

  return { rows: rows ?? [], isLoading: rows === undefined };
}

/** All events for one fan with the current script context. */
export function useFanHistory(fanId: string | null): {
  fan: Fan | null;
  rows: UsageHistoryRow[];
  isLoading: boolean;
} {
  const data = useLiveQuery(async () => {
    if (!fanId) return { fan: null, rows: [] };

    const fan = await db.fans.get(fanId);
    if (!fan) return { fan: null, rows: [] };

    const events = await db.usageEvents
      .where("[fanId+usedAt]")
      .between([fanId, Dexie.minKey], [fanId, Dexie.maxKey])
      .reverse()
      .toArray();

    const scriptIds = unique(events.map((event) => event.scriptId));
    const scripts = await db.scripts.bulkGet(scriptIds);
    const scriptById = new Map(
      scripts
        .filter((script): script is Script => Boolean(script))
        .map((script) => [script.id, script]),
    );

    const rows = events.map<UsageHistoryRow>((event) => ({
      event,
      fan,
      script: event.scriptId ? (scriptById.get(event.scriptId) ?? null) : null,
    }));

    return { fan, rows };
  }, [fanId]);

  return {
    fan: data?.fan ?? null,
    rows: data?.rows ?? [],
    isLoading: data === undefined,
  };
}
