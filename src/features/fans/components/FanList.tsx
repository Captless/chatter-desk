import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import type { FanListItem } from "../directory";
import { formatDate } from "../../../lib/dates";
import { pluralize } from "../../../lib/text";
import { Badge } from "../../../components/ui/Badge";
import { cx } from "../../../lib/cx";
import styles from "./FanList.module.css";

type FanListProps = {
  items: FanListItem[];
  selectedId: string | null;
  isLoading: boolean;
  emptyState: ReactNode;
};

export function FanList({ items, selectedId, isLoading, emptyState }: FanListProps) {
  const location = useLocation();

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
    <ul className={styles.list}>
      {items.map(({ fan, usageCount, lastUsedAt }) => {
        const selected = fan.id === selectedId;
        return (
          <li key={fan.id}>
            <Link
              to={{ pathname: `/fans/${fan.id}`, search: location.search }}
              className={cx(styles.row, selected && styles.selected)}
              aria-current={selected ? "page" : undefined}
            >
              <div className={styles.rowTop}>
                <span className={styles.name}>{fan.displayName}</span>
                {fan.status === "archived" && <Badge variant="outline">Archived</Badge>}
              </div>
              <p className={styles.meta}>
                {usageCount > 0 && lastUsedAt ? (
                  <>
                    <span>{pluralize(usageCount, "record")}</span>
                    <span className={styles.separator}>·</span>
                    <span>Last used {formatDate(lastUsedAt)}</span>
                  </>
                ) : (
                  <span className={styles.muted}>No usage recorded</span>
                )}
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
