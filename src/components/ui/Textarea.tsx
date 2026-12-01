import type { ComponentPropsWithRef } from "react";
import { cx } from "../../lib/cx";
import styles from "./FieldControl.module.css";

export type TextareaProps = ComponentPropsWithRef<"textarea"> & {
  invalid?: boolean;
};

export function Textarea({ className, invalid = false, rows = 4, ...rest }: TextareaProps) {
  return (
    <textarea
      {...rest}
      rows={rows}
      className={cx(styles.control, styles.textarea, invalid && styles.invalid, className)}
      aria-invalid={invalid || undefined}
    />
  );
}
