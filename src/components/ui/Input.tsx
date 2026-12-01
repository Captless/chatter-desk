import type { ComponentPropsWithRef } from "react";
import { cx } from "../../lib/cx";
import styles from "./FieldControl.module.css";

export type InputProps = ComponentPropsWithRef<"input"> & {
  invalid?: boolean;
};

export function Input({ className, invalid = false, ref, ...rest }: InputProps) {
  return (
    <input
      {...rest}
      ref={ref}
      className={cx(styles.control, styles.input, invalid && styles.invalid, className)}
      aria-invalid={invalid || undefined}
    />
  );
}
