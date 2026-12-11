import { useEffect, useState, type RefObject } from "react";
import { ArrowUp } from "lucide-react";
import { cx } from "../../lib/cx";
import { IconButton } from "./IconButton";
import styles from "./ScrollTopButton.module.css";

type ScrollTopButtonProps = {
  /** The scrollable element this button scrolls back to the top of. */
  targetRef: RefObject<HTMLElement | null>;
  /** Scroll distance in px before the button appears. */
  threshold?: number;
};

export function ScrollTopButton({ targetRef, threshold = 320 }: ScrollTopButtonProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;
    const sync = () => setVisible(target.scrollTop > threshold);
    sync();
    target.addEventListener("scroll", sync, { passive: true });
    return () => target.removeEventListener("scroll", sync);
  }, [targetRef, threshold]);

  return (
    <div className={cx(styles.wrap, visible && styles.visible)} aria-hidden={!visible}>
      <IconButton
        label="Back to top"
        tabIndex={visible ? 0 : -1}
        onClick={() => targetRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
      >
        <ArrowUp size={18} aria-hidden />
      </IconButton>
    </div>
  );
}
