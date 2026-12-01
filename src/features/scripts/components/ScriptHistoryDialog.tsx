import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, History, SearchX } from "lucide-react";
import type { Category, Script } from "../../../lib/db/schema";
import { containsSearch, deriveLabel, pluralize } from "../../../lib/text";
import { Badge } from "../../../components/ui/Badge";
import { Dialog } from "../../../components/ui/Dialog";
import { EmptyState } from "../../../components/ui/EmptyState";
import { SearchField } from "../../../components/ui/SearchField";
import { useScriptHistory, type UsageHistoryRow } from "../../usage/hooks/useUsageHistory";
import { formatDateTime } from "../../../lib/dates";
import styles from "./ScriptHistoryDialog.module.css";

const TYPE_LABEL = {
  original: "As written",
  edited: "Edited",
  custom: "Custom",
} as const;

type FanHistoryGroup = {
  key: string;
  name: string;
  rows: UsageHistoryRow[];
};

type ScriptHistoryDialogProps = {
  script: Script;
  category?: Category | null;
  onClose: () => void;
};

export function ScriptHistoryDialog({
  script,
  category,
  onClose,
}: ScriptHistoryDialogProps) {
  const { rows: usageRows, isLoading } = useScriptHistory(script.id);
  const [query, setQuery] = useState("");
  const [expandedFan, setExpandedFan] = useState<string | null>(null);

  const groups = useMemo<FanHistoryGroup[]>(() => {
    const byFan = new Map<string, FanHistoryGroup>();

    for (const row of usageRows) {
      const key = row.fan?.id ?? "unknown";
      const group = byFan.get(key);
      if (group) {
        group.rows.push(row);
        continue;
      }

      byFan.set(key, {
        key,
        name: row.fan?.displayName ?? "Unknown fan",
        rows: [row],
      });
    }

    return [...byFan.values()];
  }, [usageRows]);

  const needle = query.trim();
  const visibleGroups = useMemo(
    () => (needle ? groups.filter((group) => containsSearch(group.name, needle)) : groups),
    [groups, needle],
  );

  return (
    <Dialog
      open
      onClose={onClose}
      title="History"
      description={deriveLabel(script.text, 90)}
      width="md"
    >
      <div className={styles.dialog}>
        {(category || script.subcategory || script.tags.length > 0) && (
          <div className={styles.meta} aria-label="Script details">
            {category && <Badge variant="accent">{category.name}</Badge>}
            {script.subcategory && <Badge variant="outline">{script.subcategory}</Badge>}
            {script.tags.map((tag) => (
              <Badge key={tag} variant="neutral">
                {tag}
              </Badge>
            ))}
          </div>
        )}

        {groups.length > 0 && (
          <SearchField
            label="Search fan username"
            placeholder="Search fan username…"
            value={query}
            onValueChange={setQuery}
            className={styles.search}
          />
        )}

        {isLoading ? (
          <p className={styles.loading} role="status">
            Loading history…
          </p>
        ) : visibleGroups.length === 0 ? (
          <EmptyState
            compact
            icon={needle ? SearchX : History}
            title={needle ? "No matching fans" : "No history yet"}
            description={
              needle
                ? "Try a different fan username."
                : "Record a use after you send this message."
            }
          />
        ) : (
          <ul className={styles.fans} aria-label="Fans in history">
            {visibleGroups.map((group) => {
              const expanded = expandedFan === group.key;

              return (
                <li key={group.key} className={styles.fan}>
                  <button
                    type="button"
                    className={styles.fanToggle}
                    aria-expanded={expanded}
                    onClick={() => setExpandedFan(expanded ? null : group.key)}
                  >
                    <span className={styles.fanName}>{group.name}</span>
                    <span className={styles.fanCount}>
                      {pluralize(group.rows.length, "use")}
                    </span>
                    {expanded ? (
                      <ChevronDown size={14} aria-hidden />
                    ) : (
                      <ChevronRight size={14} aria-hidden />
                    )}
                  </button>

                  {expanded && (
                    <ul className={styles.records}>
                      {group.rows.map((row) => (
                        <li key={row.event.id} className={styles.record}>
                          <div className={styles.recordHead}>
                            <time dateTime={row.event.usedAt}>
                              {formatDateTime(row.event.usedAt)}
                            </time>
                            <span className={styles.type}>
                              {TYPE_LABEL[row.event.usageType]}
                            </span>
                          </div>
                          <p className={styles.text}>{row.event.textSnapshot}</p>
                          {row.event.note && (
                            <p className={styles.note}>
                              <span className={styles.noteLabel}>Note</span>
                              {row.event.note}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
