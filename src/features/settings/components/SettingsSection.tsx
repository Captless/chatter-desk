import { useId, type ReactNode } from "react";
import { cx } from "../../../lib/cx";
import styles from "./SettingsSection.module.css";

type SettingsSectionProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
};

export function SettingsSection({
  title,
  description,
  actions,
  children,
  className,
}: SettingsSectionProps) {
  const headingId = useId();

  return (
    <section
      className={cx(styles.section, className)}
      aria-labelledby={headingId}
    >
      <h3 id={headingId} className={styles.title}>
        {title}
      </h3>
      {description && <p className={styles.description}>{description}</p>}
      {actions && <div className={styles.actions}>{actions}</div>}
      {children}
    </section>
  );
}
