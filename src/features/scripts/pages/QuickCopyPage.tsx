import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Copy, Star } from "lucide-react";
import { copyText } from "../../../lib/clipboard";
import { userMessage } from "../../../lib/errors";
import { deriveLabel } from "../../../lib/text";
import { SearchField } from "../../../components/ui/SearchField";
import { useToast } from "../../../components/ui/toast-context";
import { cx } from "../../../lib/cx";
import { useScriptLibrary } from "../hooks/useScriptLibrary";
import styles from "./QuickCopyPage.module.css";

export function QuickCopyPage() {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const library = useScriptLibrary(query, null, favoritesOnly, false);
  const firstItem = library.items[0];
  const firstScript = firstItem?.script ?? null;

  const copy = useCallback(
    async (id: string, text: string) => {
      try {
        await copyText(text);
        setCopiedId(id);
        toast.notify("Copied. Paste with Ctrl+V.", "success");
      } catch (error) {
        toast.notify(userMessage(error, "Could not copy to the clipboard."), "error");
      }
    },
    [toast],
  );

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (copiedId === null) return;
    const timer = window.setTimeout(() => setCopiedId(null), 1200);
    return () => window.clearTimeout(timer);
  }, [copiedId]);

  const listLabel = useMemo(() => {
    if (library.isLoading) return "Loading…";
    const count = library.items.length;
    return count === 1 ? "1 script" : `${count} scripts`;
  }, [library.isLoading, library.items.length]);

  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && firstScript) {
      event.preventDefault();
      void copy(firstScript.id, firstScript.text);
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerTop}>
          <h1 className={styles.title}>Quick Copy</h1>
          <Link to="/scripts" className={styles.back}>
            <ArrowLeft size={13} aria-hidden />
            Full app
          </Link>
        </div>
        <p className={styles.hint}>
          Type to find a message. Press <kbd>Enter</kbd> to copy the first result, then paste
          with <kbd>Ctrl</kbd>+<kbd>V</kbd>.
        </p>
        <div className={styles.controls}>
          <SearchField
            label="Search scripts to copy"
            placeholder="Search messages, tags, category…"
            value={query}
            onValueChange={setQuery}
            onKeyDown={onSearchKeyDown}
            inputRef={inputRef}
            autoFocus
            className={styles.search}
          />
          <button
            type="button"
            className={cx(styles.filter, favoritesOnly && styles.filterActive)}
            aria-pressed={favoritesOnly}
            onClick={() => setFavoritesOnly((current) => !current)}
          >
            <Star size={13} fill={favoritesOnly ? "currentColor" : "none"} aria-hidden />
            Favorites
          </button>
        </div>
      </header>

      <div className={styles.count}>{listLabel}</div>

      {library.isLoading ? (
        <p className={styles.status}>Loading scripts…</p>
      ) : library.items.length === 0 ? (
        <p className={styles.status}>
          {query ? "No scripts match that search." : "No scripts yet. Add one in the full app."}
        </p>
      ) : (
        <ul className={styles.list}>
          {library.items.map(({ script, category }, index) => (
            <li key={script.id}>
              <button
                type="button"
                className={styles.row}
                onClick={() => void copy(script.id, script.text)}
                aria-label={`Copy ${deriveLabel(script.text, 50)}`}
              >
                <span className={styles.index} aria-hidden>
                  {index === 0 ? <Copy size={13} /> : String(index + 1)}
                </span>
                <span className={styles.text}>{script.text}</span>
                <span className={styles.meta}>
                  {category?.name}
                  {script.isFavorite && <Star size={11} fill="currentColor" aria-hidden />}
                </span>
                <span className={cx(styles.copyIcon, copiedId === script.id && styles.copied)}>
                  {copiedId === script.id ? <Check size={14} /> : <Copy size={14} />}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
