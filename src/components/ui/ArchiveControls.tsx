import { Archive } from "lucide-react";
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
