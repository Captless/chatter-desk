import { cloneElement, useId, type ReactElement, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import styles from "./Field.module.css";

type FieldControlProps = {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  "aria-required"?: boolean;
};

type FieldProps = {
  label: string;
  children: ReactElement<FieldControlProps>;
  hint?: string | undefined;
  error?: string | undefined;
  required?: boolean;
  className?: string;
  /** Optional trailing element in the label row, e.g. a character count. */
  labelAside?: ReactNode;
};

export function Field({
  label,
  children,
  hint,
  error,
  required = false,
  className,
  labelAside,
}: FieldProps) {
  const generatedId = useId();
  const controlId = children.props.id ?? generatedId;
  const hintId = hint ? `${controlId}-hint` : null;
  const errorId = error ? `${controlId}-error` : null;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  const control = cloneElement(children, {
    id: controlId,
    ...(describedBy ? { "aria-describedby": describedBy } : {}),
    ...(error ? { "aria-invalid": true } : {}),
    ...(required ? { "aria-required": true } : {}),
  });

  return (
    <div className={cx(styles.field, className)}>
      <div className={styles.labelRow}>
        <label className={styles.label} htmlFor={controlId}>
          {label}
          {required && (
            <span className={styles.required} aria-hidden>
              *
            </span>
          )}
        </label>
        {labelAside}
      </div>
      {control}
      {hint && (
        <p id={hintId ?? undefined} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId ?? undefined} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
