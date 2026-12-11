import { useRef, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import { ScrollTopButton } from "../ui/ScrollTopButton";
import styles from "./SplitWorkspace.module.css";

type SplitWorkspaceProps = {
  listHeader: ReactNode;
  list: ReactNode;
  detail: ReactNode;
  className?: string;
};

/**
 * Desktop list/detail workspace used by Scripts and Fans. Both panes scroll
 * independently; below 860px the panes stack.
 */
export function SplitWorkspace({
  listHeader,
  list,
  detail,
  className,
}: SplitWorkspaceProps) {
  const listBodyRef = useRef<HTMLDivElement>(null);
  return (
    <div className={cx(styles.workspace, className)}>
      <section className={styles.listPane} aria-label="List">
        <div className={styles.listHead}>{listHeader}</div>
        <div className={styles.listBody} ref={listBodyRef}>
          {list}
        </div>
        <ScrollTopButton targetRef={listBodyRef} />
      </section>
      <section className={styles.detailPane} aria-label="Details">
        {detail}
      </section>
    </div>
  );
}
