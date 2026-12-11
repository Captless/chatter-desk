import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Check, Copy, Star } from "lucide-react";
import { COPY_SUCCESS_MESSAGE, copyText } from "../../../lib/clipboard";
import { userMessage } from "../../../lib/errors";
import { deriveLabel } from "../../../lib/text";
import { Badge } from "../../../components/ui/Badge";
import { SearchField } from "../../../components/ui/SearchField";
import { Select } from "../../../components/ui/Select";
import { useToast } from "../../../components/ui/toast-context";
import { cx } from "../../../lib/cx";
import { groupScriptItems } from "../library";
import { useCategories } from "../hooks/useCategoryData";
import { useScriptLibrary } from "../hooks/useScriptLibrary";
import styles from "./QuickCopyPage.module.css";

type QuickFilter = "all" | "favorites" | "none" | `category:${string}`;

function isCategoryFilter(filter: QuickFilter): filter is `category:${string}` {
  return filter.startsWith("category:");
}

function filterFromValue(value: string): QuickFilter {
  if (value === "favorites" || value === "none") return value;
  return value ? (`category:${value}` as QuickFilter) : "all";
}

function filterValue(filter: QuickFilter): string {
  if (filter === "all") return "";
  return isCategoryFilter(filter) ? filter.slice("category:".length) : filter;
}

export function QuickCopyPage() {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<QuickFilter>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Keeps category headings directly below the sticky search bar even when
  // the controls wrap on narrow screens.
  useLayoutEffect(() => {
    const page = pageRef.current;
    const header = headerRef.current;
    if (!page || !header) return;

    const sync = () => {
      const height = header.getBoundingClientRect().height;
      if (height > 0) page.style.setProperty("--sticky-header-height", `${height}px`);
    };
    sync();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  const categories = useCategories();
  const categoryId = isCategoryFilter(filter) ? filter.slice("category:".length) : null;
  const favoritesOnly = filter === "favorites";
  const uncategorizedOnly = filter === "none";

  const library = useScriptLibrary(query, categoryId, favoritesOnly, false);
  const items = useMemo(
    () =>
      uncategorizedOnly
        ? library.items.filter(({ script }) => script.categoryId === null)
        : library.items,
    [library.items, uncategorizedOnly],
  );
  const groups = useMemo(() => groupScriptItems(items), [items]);
  const firstScript = items[0]?.script ?? null;

  const copy = useCallback(
    async (id: string, text: string) => {
      try {
        await copyText(text);
        setCopiedId(id);
        toast.notify(COPY_SUCCESS_MESSAGE, "success");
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
    const count = items.length;
    return count === 1 ? "1 script" : `${count} scripts`;
  }, [library.isLoading, items.length]);

  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && firstScript) {
      event.preventDefault();
      void copy(firstScript.id, firstScript.text);
    }
  }

  return (
    <div className={styles.page} ref={pageRef}>
      <header className={styles.header} ref={headerRef}>
        <div className={styles.headerTop}>
          <h1 className={styles.title}>Quick Copy</h1>
        </div>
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
          <Select
            className={styles.categoryFilter}
            aria-label="Filter by category"
            value={filterValue(filter)}
            onChange={(event) => setFilter(filterFromValue(event.target.value))}
          >
            <option value="">All categories</option>
            <option value="favorites">Favorites</option>
            {(categories ?? []).map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
                {category.status === "archived" ? " (archived)" : ""}
              </option>
            ))}
            <option value="none">No category</option>
          </Select>
        </div>
      </header>

      <div className={styles.count}>{listLabel}</div>

      {library.isLoading ? (
        <p className={styles.status}>Loading scripts…</p>
      ) : items.length === 0 ? (
        <p className={styles.status}>
          {query || filter !== "all"
            ? "No scripts match that search or filter."
            : "No scripts yet. Add one in Scripts."}
        </p>
      ) : (
        <div className={styles.groups}>
          {groups.map((group) => (
            <section key={group.key} className={styles.group} aria-label={group.label}>
              <h2 className={styles.groupTitle}>
                {group.label}
                <span className={styles.groupCount}>{group.items.length}</span>
              </h2>
              <ul className={styles.list}>
                {group.items.map(({ script }) => (
                  <li key={script.id}>
                    <button
                      type="button"
                      className={styles.row}
                      onClick={() => void copy(script.id, script.text)}
                      aria-label={`Copy ${deriveLabel(script.text, 50)}`}
                    >
                      <span className={styles.rowMain}>
                        <span className={styles.text}>{script.text}</span>
                        <span className={styles.labels}>
                                {script.tags.slice(0, 3).map((tag) => (
                            <Badge key={tag}>{tag}</Badge>
                          ))}
                          {script.tags.length > 3 && (
                            <Badge title={script.tags.slice(3).join(", ")}>
                              +{script.tags.length - 3}
                            </Badge>
                          )}
                          {script.isFavorite && (
                            <span className={styles.favoriteLabel} aria-label="Favorite">
                              <Star size={12} fill="currentColor" aria-hidden />
                            </span>
                          )}
                        </span>
                      </span>
                      <span className={cx(styles.copyIcon, copiedId === script.id && styles.copied)}>
                        {copiedId === script.id ? <Check size={14} /> : <Copy size={14} />}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
