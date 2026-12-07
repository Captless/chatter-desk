import {
  Children,
  Fragment,
  isValidElement,
  type ComponentPropsWithRef,
} from "react";
import { Loader2 } from "lucide-react";
import { cx } from "../../lib/cx";
import styles from "./Button.module.css";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md";

export type ButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
};

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  fullWidth = false,
  className,
  disabled,
  children,
  type = "button",
  "aria-label": ariaLabel,
  ...rest
}: ButtonProps) {
  const parts = Children.toArray(children);
  const hasIcon = parts.some(
    (part) => isValidElement(part) && typeof part.type !== "string",
  );
  const label = parts
    .filter(
      (part): part is string | number =>
        typeof part === "string" || typeof part === "number",
    )
    .join("")
    .trim();

  return (
    <button
      {...rest}
      type={type}
      className={cx(
        styles.button,
        styles[variant],
        styles[size],
        hasIcon && styles.hasIcon,
        fullWidth && styles.fullWidth,
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-label={ariaLabel ?? (hasIcon && label ? label : undefined)}
    >
      {loading && <Loader2 size={15} className={styles.spinner} aria-hidden />}
      {parts.map((part, index) =>
        typeof part === "string" || typeof part === "number" ? (
          <span key={index} className={styles.label}>
            {part}
          </span>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </button>
  );
}
