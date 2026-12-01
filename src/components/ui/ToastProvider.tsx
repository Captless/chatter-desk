import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { IconButton } from "./IconButton";
import { ToastContext, type ToastTone } from "./toast-context";
import { cx } from "../../lib/cx";
import styles from "./ToastProvider.module.css";

type ToastRecord = {
  id: number;
  message: string;
  tone: ToastTone;
};

const ICONS = {
  default: Info,
  success: CheckCircle2,
  error: AlertTriangle,
} as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const timers = useRef(new Map<number, number>());
  const nextId = useRef(1);

  const remove = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastTone = "default") => {
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-2), { id, message, tone }]);
      timers.current.set(
        id,
        window.setTimeout(() => remove(id), tone === "error" ? 6000 : 4200),
      );
    },
    [remove],
  );

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      activeTimers.forEach((timer) => window.clearTimeout(timer));
      activeTimers.clear();
    };
  }, []);

  const api = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div className={styles.viewport} aria-live="polite" aria-atomic="false">
          {toasts.map((toast) => {
            const Icon = ICONS[toast.tone];
            return (
              <div
                key={toast.id}
                className={cx(styles.toast, styles[toast.tone])}
                role={toast.tone === "error" ? "alert" : "status"}
              >
                <Icon size={16} aria-hidden className={styles.icon} />
                <p className={styles.message}>{toast.message}</p>
                <IconButton
                  label="Dismiss notification"
                  size="sm"
                  onClick={() => remove(toast.id)}
                >
                  <X size={14} aria-hidden />
                </IconButton>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}
