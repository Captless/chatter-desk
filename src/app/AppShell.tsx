import { useRef } from "react";
import { Outlet } from "react-router-dom";
import { Sidebar } from "../components/layout/Sidebar";
import { ScrollTopButton } from "../components/ui/ScrollTopButton";
import { useAutoSync } from "../features/sync/hooks/useAutoSync";
import styles from "./AppShell.module.css";

export function AppShell() {
  const mainRef = useRef<HTMLElement>(null);
  useAutoSync();
  return (
    <div className={styles.shell}>
      <a href="#main-content" className={styles.skip}>
        Skip to content
      </a>
      <Sidebar />
      <main id="main-content" className={styles.main} tabIndex={-1} ref={mainRef}>
        <div className={styles.content}>
          <Outlet />
        </div>
      </main>
      <ScrollTopButton targetRef={mainRef} />
    </div>
  );
}
