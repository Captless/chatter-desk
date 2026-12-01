import { AlertTriangle, RotateCcw } from "lucide-react";
import { Link, isRouteErrorResponse, useRouteError } from "react-router-dom";
import { Button } from "../components/ui/Button";
import styles from "./RouteErrorPage.module.css";

export function RouteErrorPage() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <div className={styles.page}>
      <div className={styles.card} role="alert">
        <span className={styles.mark} aria-hidden>
          C
        </span>
        <span className={styles.icon} aria-hidden>
          <AlertTriangle size={20} />
        </span>
        <h1 className={styles.title}>
          {notFound ? "That page does not exist" : "Chatter Desk hit a problem"}
        </h1>
        <p className={styles.description}>
          {notFound
            ? "The link may be out of date. Return to the workspace to continue."
            : "Something interrupted this screen. Saved scripts and history are still in this browser; reloading usually restores the workspace."}
        </p>
        <div className={styles.actions}>
          <Button onClick={() => window.location.reload()}>
            <RotateCcw size={14} aria-hidden />
            Reload
          </Button>
          <Link className={styles.backLink} to="/scripts">
            Back to scripts
          </Link>
        </div>
      </div>
    </div>
  );
}
