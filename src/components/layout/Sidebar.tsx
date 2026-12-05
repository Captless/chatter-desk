import {
  ClipboardCopy,
  Download,
  FileText,
  HardDrive,
  Settings,
  Users,
  Workflow,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { useInstallPrompt } from "../../app/useInstallPrompt";
import { cx } from "../../lib/cx";
import styles from "./Sidebar.module.css";

const NAV_ITEMS = [
  { to: "/quick", label: "Quick Copy", icon: ClipboardCopy },
  { to: "/scripts", label: "Scripts", icon: FileText },
  { to: "/fans", label: "Fans", icon: Users },
  { to: "/flows", label: "Flows", icon: Workflow },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const { canInstall, install } = useInstallPrompt();

  return (
    <aside className={styles.sidebar}>
      <Link to="/scripts" className={styles.brand} aria-label="Chatter Desk home">
        <span className={styles.mark} aria-hidden>
          C
        </span>
        <span className={styles.brandText}>
          <span className={styles.brandName}>Chatter Desk</span>
          <span className={styles.brandHint}>Local workspace</span>
        </span>
      </Link>

      <nav aria-label="Primary">
        <p className={styles.navLabel}>Workspace</p>
        <div className={styles.nav}>
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              title={label}
              aria-label={label}
              className={({ isActive }) => cx(styles.link, isActive && styles.active)}
            >
              <Icon size={16} strokeWidth={1.75} aria-hidden />
              <span className={styles.linkLabel}>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      <div className={styles.spacer} />

      {canInstall && (
        <button type="button" className={styles.install} onClick={() => void install()}>
          <Download size={14} strokeWidth={1.75} aria-hidden />
          <span className={styles.installLabel}>Install app</span>
        </button>
      )}

      <div
        className={styles.footer}
        title="Saved in this browser only. Clearing site data removes it."
      >
        <HardDrive size={14} strokeWidth={1.6} aria-hidden />
        <span className={styles.footerText}>
          Saved in this browser only. Clearing site data removes it.
        </span>
      </div>
    </aside>
  );
}
