import type { ComponentPropsWithRef } from "react";
import { ChevronDown } from "lucide-react";
import { cx } from "../../lib/cx";
import styles from "./FieldControl.module.css";

export type SelectProps = ComponentPropsWithRef<"select"> & {
  invalid?: boolean;
};

export function Select({ className, invalid = false, children, ...rest }: SelectProps) {
  return (
    <div className={styles.selectWrap}>
      <select
        {...rest}
        className={cx(styles.control, styles.select, invalid && styles.invalid, className)}
        aria-invalid={invalid || undefined}
      >
        {children}
      </select>
      <ChevronDown size={15} aria-hidden className={styles.selectIcon} />
    </div>
  );
}
