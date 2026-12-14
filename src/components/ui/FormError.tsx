import type { ReactNode } from "react";
import styles from "./FormError.module.css";

type FormErrorProps = {
  children: ReactNode;
};

/** Shared inline error used by every form dialog. */
export function FormError({ children }: FormErrorProps) {
  return (
    <p className={styles.error} role="alert">
      {children}
    </p>
  );
}
