import { useMemo, type ReactNode } from "react";
import { groupScriptItems } from "../library";
import type { ScriptListItem } from "../hooks/useScriptLibrary";
import { ScriptCard } from "./ScriptCard";
import styles from "./ScriptList.module.css";

type ScriptListProps = {
  items: ScriptListItem[];
  isLoading: boolean;
  emptyState: ReactNode;
  highlightId?: string | null;
};

export function ScriptList({
  items,
  isLoading,
  emptyState,
  highlightId = null,
}: ScriptListProps) {
  const groups = useMemo(() => groupScriptItems(items), [items]);

  if (isLoading) {
    return (
      <div className={styles.skeletons} aria-hidden>
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className={styles.skeletonRow}>
            <div className={`${styles.skeletonLine} ${styles.skeletonTitle}`} />
            <div className={`${styles.skeletonLine} ${styles.skeletonMeta}`} />
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return <div className={styles.emptyWrap}>{emptyState}</div>;
  }

  return (
    <div className={styles.groups}>
      {groups.map((group) => (
        <section key={group.key} className={styles.group} aria-label={group.label}>
          <h3 className={styles.groupTitle}>
            {group.label}
            <span className={styles.groupCount}>{group.items.length}</span>
          </h3>
          <ul className={styles.cards}>
            {group.items.map((item) => (
              <ScriptCard
                key={item.script.id}
                script={item.script}
                category={item.category}
                highlighted={highlightId === item.script.id}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
