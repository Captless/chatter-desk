import type { ComponentPropsWithRef } from "react";
import { cx } from "../../lib/cx";
import styles from "./IconButton.module.css";

export type IconButtonProps = Omit<ComponentPropsWithRef<"button">, "aria-label"> & {
  /** Accessible name; the button has no visible text. */
  label: string;
  variant?: "default" | "danger";
  size?: "sm" | "md";
};

export function IconButton({
  label,
  variant = "default",
  size = "md",
  className,
  type = "button",
  children,
  ...rest
}: IconButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      title={label}
      className={cx(styles.button, styles[variant], styles[size], className)}
    >
      {children}
    </button>
  );
}
