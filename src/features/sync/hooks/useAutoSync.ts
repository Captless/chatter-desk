import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { userMessage } from "../../../lib/errors";
import { getSyncSession, syncNow } from "../services/sync-engine";

const SYNC_INTERVAL_MS = 5000;

export function useAutoSync() {
  const session = useLiveQuery(() => getSyncSession(), []);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enabled = session?.enabled ?? false;

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;

    async function tick() {
      if (disposed || document.hidden) return;
      setSyncing(true);
      try {
        await syncNow();
        if (!disposed) setError(null);
      } catch (caught) {
        if (!disposed) {
          setError(userMessage(caught, "Could not sync changes."));
        }
      } finally {
        if (!disposed) setSyncing(false);
      }
    }

    const initial = window.setTimeout(() => void tick(), 0);
    const interval = window.setInterval(() => void tick(), SYNC_INTERVAL_MS);
    const onOnline = () => void tick();
    const onVisibility = () => {
      if (!document.hidden) void tick();
    };

    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      disposed = true;
      window.clearTimeout(initial);
      window.clearInterval(interval);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled]);

  return { enabled, syncing, error, lastSyncAt: session?.lastSyncAt ?? null };
}
