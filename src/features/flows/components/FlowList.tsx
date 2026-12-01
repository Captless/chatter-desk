import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import type { FlowListItem } from "../hooks/useFlows";
import { pluralize, truncate } from "../../../lib/text";
import { Badge } from "../../../components/ui/Badge";
import { cx } from "../../../lib/cx";
import styles from "./FlowList.module.css";

type FlowListProps = {
  items: FlowListItem[];
  selectedId: string | null;
  isLoading: boolean;
  emptyState: ReactNode;
};

export function FlowList({ items, selectedId, isLoading, emptyState }: FlowListProps) {
  const location = useLocation();

  if (isLoading) {
    return (
      <div className={styles.skeletons} aria-hidden>
        {[0, 1, 2].map((row) => (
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
    <ul className={styles.list}>
      {items.map(({ flow, stepCount }) => {
        const selected = flow.id === selectedId;
        return (
          <li key={flow.id}>
            <Link
              to={{ pathname: `/flows/${flow.id}`, search: location.search }}
              className={cx(styles.row, selected && styles.selected)}
              aria-current={selected ? "page" : undefined}
            >
              <div className={styles.rowTop}>
                <span className={styles.name}>{flow.name}</span>
                {flow.status === "archived" && <Badge variant="outline">Archived</Badge>}
              </div>
              {flow.description && (
                <p className={styles.description}>{truncate(flow.description, 90)}</p>
              )}
              <p className={styles.meta}>{pluralize(stepCount, "step")}</p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
