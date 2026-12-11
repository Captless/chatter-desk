import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Archive, ArrowLeft, FileText, Plus, SearchX, Star, Tag, X } from "lucide-react";
import type { Script } from "../../../lib/db/schema";
import { pluralize } from "../../../lib/text";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { ArchiveToggle } from "../../../components/ui/ArchiveControls";
import { EmptyState } from "../../../components/ui/EmptyState";
import { SearchField } from "../../../components/ui/SearchField";
import { Select } from "../../../components/ui/Select";
import { PageHeader } from "../../../components/layout/PageHeader";
import { afterCreatePath } from "../../../app/navigation";
import { useCategories } from "../hooks/useCategoryData";
import { useScriptLibrary } from "../hooks/useScriptLibrary";
import { CategoryManagerDialog } from "../components/CategoryManagerDialog";
import { CategoryOverview } from "../components/CategoryOverview";
import { ScriptDetail } from "../components/ScriptDetail";
import { ScriptEditorDialog } from "../components/ScriptEditorDialog";
import { ScriptList } from "../components/ScriptList";
import styles from "./ScriptsPage.module.css";

type EditorTarget = {
  script: Script | null;
  initialText: string;
  initialCategoryId: string | null;
};

export function ScriptsPage() {
  const { scriptId = null } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [editorTarget, setEditorTarget] = useState<EditorTarget | null>(null);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  // Keeps category headings directly below the sticky toolbar even when
  // the controls wrap on narrow screens.
  useLayoutEffect(() => {
    const page = pageRef.current;
    const toolbar = toolbarRef.current;
    if (!page || !toolbar) return;

    const sync = () => {
      const height = toolbar.getBoundingClientRect().height;
      if (height > 0) page.style.setProperty("--sticky-header-height", `${height}px`);
    };
    sync();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!highlightId) return;
    const timer = window.setTimeout(() => setHighlightId(null), 2000);
    return () => window.clearTimeout(timer);
  }, [highlightId]);

  const query = searchParams.get("q") ?? "";
  const categoryFilter = searchParams.get("category");
  const categoryId = categoryFilter && categoryFilter.length > 0 ? categoryFilter : null;
  const showArchived = searchParams.get("archived") === "1";
  const favoritesOnly = searchParams.get("favorites") === "1";
  const hasFilters = Boolean(query || categoryId || showArchived || favoritesOnly);

  const library = useScriptLibrary(query, categoryId, favoritesOnly, showArchived);
  const categories = useCategories() ?? [];
  const selectedCategory =
    categories.find((category) => category.id === categoryId) ?? null;
  const defaultCategoryId =
    categories.find(
      (category) => category.id === categoryId && category.status === "active",
    )?.id ?? null;

  function updateFilter(key: string, value: string | null) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  }

  function selectCategory(value: string) {
    const next = new URLSearchParams(searchParams);
    if (value === "favorites") {
      next.set("favorites", "1");
      next.delete("category");
    } else {
      next.delete("favorites");
      if (value) next.set("category", value);
      else next.delete("category");
    }
    navigate({ pathname: "/scripts", search: next.toString() }, { replace: true });
  }

  function clearFilters() {
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  function openCreate() {
    setEditorTarget({
      script: null,
      initialText: "",
      initialCategoryId: defaultCategoryId,
    });
  }

  function clearSelection() {
    navigate({ pathname: "/scripts", search: location.search }, { replace: true });
  }

  const emptyState =
    library.totalScripts === 0 ? (
      <EmptyState
        compact
        icon={FileText}
        title="No scripts yet"
        description="Add your first message. No title is needed, just the text."
        action={
          <Button variant="primary" size="sm" onClick={openCreate}>
            <Plus size={14} aria-hidden />
            Add script
          </Button>
        }
      />
    ) : showArchived && (query || categoryId) ? (
      <EmptyState
        compact
        icon={SearchX}
        title="No archived scripts match"
        description="Try different words, another category, or clear the filters."
        action={
          <Button size="sm" onClick={clearFilters}>
            <X size={14} aria-hidden />
            Clear filters
          </Button>
        }
      />
    ) : showArchived ? (
      <EmptyState
        compact
        icon={Archive}
        title="No archived scripts"
        description="Scripts you archive will appear here with their history intact."
        action={
          <Button size="sm" onClick={() => updateFilter("archived", null)}>
            <ArrowLeft size={14} aria-hidden />
            Back to active scripts
          </Button>
        }
      />
    ) : favoritesOnly ? (
      <EmptyState
        compact
        icon={Star}
        title="No favorite scripts yet"
        description="Star a script to pin it to this filter."
        action={
          <Button size="sm" onClick={() => updateFilter("favorites", null)}>
            <ArrowLeft size={14} aria-hidden />
            Back to all scripts
          </Button>
        }
      />
    ) : (
      <EmptyState
        compact
        icon={SearchX}
        title="No matching scripts"
        description="Try different words, another category, or clear the filters."
        action={
          <Button size="sm" onClick={clearFilters}>
            <X size={14} aria-hidden />
            Clear filters
          </Button>
        }
      />
    );

  const listLabel = hasFilters
    ? pluralize(library.items.length, "match", "matches")
    : pluralize(library.items.length, "script");

  return (
    <div className={styles.page} ref={pageRef}>
      <PageHeader
        title="Scripts"
        description="Find a message, copy it, and record what you sent."
        actions={
          <>
            <Button onClick={() => setCategoryManagerOpen(true)}>
              <Tag size={14} aria-hidden />
              Categories
            </Button>
            <Button variant="primary" onClick={openCreate}>
              <Plus size={14} aria-hidden />
              Add script
            </Button>
          </>
        }
      />

      <div className={styles.toolbar} ref={toolbarRef}>
        <SearchField
          className={styles.search}
          label="Search scripts"
          placeholder="Search messages, tags, category…"
          value={query}
          onValueChange={(value) => updateFilter("q", value)}
        />
        <Select
          className={styles.categoryFilter}
          aria-label="Filter by category"
          value={favoritesOnly ? "favorites" : (categoryId ?? "")}
          onChange={(event) => selectCategory(event.target.value)}
        >
          <option value="">All categories</option>
          <option value="favorites">Favorites</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
              {category.status === "archived" ? " (archived)" : ""}
            </option>
          ))}
        </Select>
        <ArchiveToggle active={showArchived} onClick={() => updateFilter("archived", showArchived ? null : "1")} />
        {hasFilters && (
          <Button variant="ghost" onClick={clearFilters}>
            <X size={14} aria-hidden />
            Clear
          </Button>
        )}
      </div>

      {scriptId ? (
        <section className={styles.detailSurface}>
          <ScriptDetail
            key={scriptId}
            scriptId={scriptId}
            onClearSelection={clearSelection}
          />
        </section>
      ) : categoryId ? (
        <CategoryOverview
          categoryId={categoryId}
          categoryName={selectedCategory?.name ?? "Category"}
          items={library.items}
          isLoading={library.isLoading}
          query={query}
          showArchived={showArchived}
        />
      ) : (
        <div className={styles.listView}>
          <div className={styles.listHeader}>
            <span>{library.isLoading ? "Loading…" : listLabel}</span>
            {favoritesOnly && <Badge variant="accent">Favorites</Badge>}
            {showArchived && <Badge variant="outline">Archive view</Badge>}
          </div>
          <ScriptList
            items={library.items}
            isLoading={library.isLoading}
            emptyState={emptyState}
            highlightId={highlightId}
          />
        </div>
      )}

      {editorTarget && (
        <ScriptEditorDialog
          script={editorTarget.script}
          initialText={editorTarget.initialText}
          initialCategoryId={editorTarget.initialCategoryId}
          onClose={() => setEditorTarget(null)}
          onSaved={(result) => {
            setHighlightId(result.scriptId);
            navigate(afterCreatePath("scripts"), { replace: true });
          }}
        />
      )}

      {categoryManagerOpen && (
        <CategoryManagerDialog onClose={() => setCategoryManagerOpen(false)} />
      )}
    </div>
  );
}
