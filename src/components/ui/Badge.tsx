import type { ReactNode } from "react";
import { cx } from "../../lib/cx";
import styles from "./Badge.module.css";

type BadgeVariant = "neutral" | "accent" | "success" | "warning" | "danger" | "outline";
type BadgeSize = "sm" | "md";

type BadgeProps = {
  children: ReactNode;
  variant?: BadgeVariant;
  size?: BadgeSize;
  className?: string;
  title?: string;
};

export function Badge({
  children,
  variant = "neutral",
  size = "md",
  className,
  title,
}: BadgeProps) {
  return (
    <span
      title={title}
      className={cx(styles.badge, styles[variant], size === "sm" && styles.sm, className)}
    >
      {children}
    </span>
  );
}
