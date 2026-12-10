import { useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import type { Script } from "../../../lib/db/schema";
import { formatDate, formatDateTime } from "../../../lib/dates";
import { containsSearch, deriveLabel, normalizeForSearch } from "../../../lib/text";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { SearchField } from "../../../components/ui/SearchField";
import { Select } from "../../../components/ui/Select";
import { useCategories } from "../hooks/useCategoryData";
import styles from "./ScriptPicker.module.css";

type ScriptPickerProps = {
  scripts: Script[];
  selected: Script | null;
  onSelect: (script: Script | null) => void;
  label: string;
  usedByScript?: Map<string, { fanName: string; usedAt: string }>;
};

export function ScriptPicker({
  scripts,
  selected,
  onSelect,
  label,
  usedByScript,
}: ScriptPickerProps) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const categories = useCategories();

  const categoryById = useMemo(
    () => new Map((categories ?? []).map((category) => [category.id, category])),
    [categories],
  );

  if (selected) {
    const used = usedByScript?.get(selected.id);
    return (
      <div className={styles.selected}>
        <div className={styles.selectedText}>
          <span className={styles.selectedName}>{selected.text || "No text."}</span>
          {used && (
            <Badge variant="warning" title={`Last recorded ${formatDateTime(used.usedAt)}`}>
              Used with {used.fanName} · {formatDate(used.usedAt)}
            </Badge>
          )}
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            onSelect(null);
            setQuery("");
            setCategoryFilter("");
          }}
        >
          <Pencil size={14} aria-hidden />
          Change
        </Button>
      </div>
    );
  }

  const usedCategories = (categories ?? []).filter((category) =>
    scripts.some((script) => script.categoryId === category.id),
  );
  const uncategorizedCount = scripts.filter((script) => script.categoryId === null).length;
  const needle = normalizeForSearch(query);
  const matches = scripts.filter((script) => {
    if (categoryFilter === "none" && script.categoryId !== null) return false;
    if (
      categoryFilter &&
      categoryFilter !== "none" &&
      script.categoryId !== categoryFilter
    ) {
      return false;
    }

    const categoryName = script.categoryId
      ? (categoryById.get(script.categoryId)?.name ?? "")
      : "";
    return (
      containsSearch(script.text, needle) ||
      containsSearch(categoryName, needle) ||
      script.tags.some((tag) => containsSearch(tag, needle))
    );
  });

  return (
    <div className={styles.picker}>
      <SearchField
        label={label}
        placeholder="Search text, tags, or category…"
        value={query}
        onValueChange={setQuery}
      />
      {(usedCategories.length > 0 || uncategorizedCount > 0) && (
        <Select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
        >
          <option value="">All categories ({scripts.length})</option>
          {usedCategories.map((category) => {
            const count = scripts.filter(
              (script) => script.categoryId === category.id,
            ).length;
            return (
              <option key={category.id} value={category.id}>
                {category.name}
                {category.status === "archived" ? " (archived)" : ""} ({count})
              </option>
            );
          })}
          {uncategorizedCount > 0 && (
            <option value="none">No category ({uncategorizedCount})</option>
          )}
        </Select>
      )}
      {matches.length > 0 && (
        <ul className={styles.results}>
          {matches.map((script) => {
            const used = usedByScript?.get(script.id);
            return (
              <li key={script.id} title={script.text}>
                <button
                  type="button"
                  className={styles.resultButton}
                  disabled={Boolean(used)}
                  onClick={() => onSelect(script)}
                >
                  <span className={styles.resultText}>
                    {deriveLabel(script.text, 100)}
                  </span>
                  {used ? (
                    <Badge
                      variant="warning"
                      title={`Last recorded ${formatDateTime(used.usedAt)}`}
                    >
                      Used with {used.fanName} · {formatDate(used.usedAt)}
                    </Badge>
                  ) : (
                    <Badge variant="outline">
                      {script.categoryId
                        ? (categoryById.get(script.categoryId)?.name ?? "No category")
                        : "No category"}
                    </Badge>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {scripts.length === 0 && (
        <p className={styles.hint}>No active scripts yet. Add a script first.</p>
      )}
      {scripts.length > 0 && matches.length === 0 && (
        <p className={styles.hint}>No active scripts match that search.</p>
      )}
    </div>
  );
}
