import type { ReactNode } from "react";
import { cx } from "../../lib/cx";
import styles from "./Badge.module.css";

type BadgeVariant = "neutral" | "accent" | "success" | "warning" | "danger" | "outline";

type BadgeProps = {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
  title?: string;
};

export function Badge({ children, variant = "neutral", className, title }: BadgeProps) {
  return (
    <span title={title} className={cx(styles.badge, styles[variant], className)}>
      {children}
    </span>
  );
}
