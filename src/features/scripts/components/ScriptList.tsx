import { type ReactNode } from "react";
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
    <ul className={styles.cards}>
      {items.map((item) => (
        <ScriptCard
          key={item.script.id}
          script={item.script}
          category={item.category}
          showCategory
          highlighted={highlightId === item.script.id}
        />
      ))}
    </ul>
  );
}
