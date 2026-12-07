import { Archive, ArchiveRestore } from "lucide-react";
import { Button } from "./Button";
import { cx } from "../../lib/cx";
import styles from "./ArchiveControls.module.css";

type ArchiveToggleProps = {
  active: boolean;
  onClick: () => void;
  label?: string;
};

export function ArchiveToggle({
  active,
  onClick,
  label = "Archived",
}: ArchiveToggleProps) {
  return (
    <Button
      size="sm"
      variant="ghost"
      aria-pressed={active}
      onClick={onClick}
      className={cx(styles.toggle, active && styles.toggleActive)}
    >
      <Archive size={14} aria-hidden />
      {label}
    </Button>
  );
}

type ArchiveActionProps = {
  archived: boolean;
  onClick: () => void;
  name: string;
};

export function ArchiveAction({
  archived,
  onClick,
  name,
}: ArchiveActionProps) {
  return (
    <Button size="sm" variant="ghost" aria-label={`${archived ? "Restore" : "Archive"} ${name}`} onClick={onClick} className={styles.action}>
      {archived ? <ArchiveRestore size={14} aria-hidden /> : <Archive size={14} aria-hidden />}
      {archived ? "Restore" : "Archive"}
    </Button>
  );
}
