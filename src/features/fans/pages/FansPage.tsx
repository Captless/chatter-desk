import { useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Archive, Plus, SearchX, UserRound, Users } from "lucide-react";
import type { Fan } from "../../../lib/db/schema";
import { pluralize } from "../../../lib/text";
import { ActionMenu } from "../../../components/ui/ActionMenu";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { EmptyState } from "../../../components/ui/EmptyState";
import { SearchField } from "../../../components/ui/SearchField";
import { SplitWorkspace } from "../../../components/layout/SplitWorkspace";
import { PageHeader } from "../../../components/layout/PageHeader";
import { useFanDirectory } from "../hooks/useFanDirectory";
import { FanDetail } from "../components/FanDetail";
import { FanEditorDialog } from "../components/FanEditorDialog";
import { FanList } from "../components/FanList";
import { afterCreatePath } from "../../../app/navigation";
import styles from "./FansPage.module.css";

export function FansPage() {
  const { fanId = null } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [editorTarget, setEditorTarget] = useState<{ fan: Fan | null } | null>(null);

  const query = searchParams.get("q") ?? "";
  const showArchived = searchParams.get("archived") === "1";

  const directory = useFanDirectory(query, showArchived);

  function updateFilter(key: string, value: string | null) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  }

  function clearFilters() {
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  function clearSelection() {
    navigate({ pathname: "/fans", search: location.search }, { replace: true });
  }

  const emptyState =
    directory.totalFans === 0 ? (
      <EmptyState
        compact
        icon={Users}
        title="No fans yet"
        description="Add a fan after sending a message to keep a record of what was used."
        action={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setEditorTarget({ fan: null })}
          >
            <Plus size={14} aria-hidden />
            Add fan
          </Button>
        }
      />
    ) : showArchived ? (
      <EmptyState
        compact
        icon={Archive}
        title="No archived fans"
        description="Fans you archive will appear here with their history intact."
        action={
          <Button size="sm" onClick={() => updateFilter("archived", null)}>
            Back to active fans
          </Button>
        }
      />
    ) : (
      <EmptyState
        compact
        icon={SearchX}
        title="No matching fans"
        description="Try different words, or clear the search."
        action={
          <Button size="sm" onClick={clearFilters}>
            Clear search
          </Button>
        }
      />
    );

  const listLabel = query
    ? pluralize(directory.items.length, "match", "matches")
    : pluralize(directory.items.length, "fan");

  return (
    <div className={styles.page}>
      <PageHeader
        title="Fans"
        description="Look up a fan and review what you have recorded sending them."
        actions={
          <>
            <ActionMenu
              label="Fan options"
              items={[
                {
                  label: showArchived ? "Show active fans" : "Show archived fans",
                  icon: <Archive size={14} aria-hidden />,
                  onSelect: () => updateFilter("archived", showArchived ? null : "1"),
                },
              ]}
            />
            <Button variant="primary" onClick={() => setEditorTarget({ fan: null })}>
              <Plus size={14} aria-hidden />
              Add fan
            </Button>
          </>
        }
      />

      <div className={styles.toolbar}>
        <SearchField
          className={styles.search}
          label="Search fans"
          placeholder="Search fan aliases…"
          value={query}
          onValueChange={(value) => updateFilter("q", value)}
        />
        {query && (
          <Button variant="ghost" onClick={() => updateFilter("q", null)}>
            Clear
          </Button>
        )}
      </div>

      <SplitWorkspace
        listHeader={
          <>
            <span>{directory.isLoading ? "Loading…" : listLabel}</span>
            {showArchived && <Badge variant="outline">Archive view</Badge>}
          </>
        }
        list={
          <FanList
            items={directory.items}
            selectedId={fanId}
            isLoading={directory.isLoading}
            emptyState={emptyState}
          />
        }
        detail={
          fanId ? (
            <FanDetail key={fanId} fanId={fanId} onClearSelection={clearSelection} />
          ) : (
            <div className={styles.detailEmpty}>
              <EmptyState
                compact
                icon={UserRound}
                title="Select a fan"
                description="Choose one from the list to review their note and recorded history."
              />
            </div>
          )
        }
      />

      {editorTarget && (
        <FanEditorDialog
          fan={editorTarget.fan}
          onClose={() => setEditorTarget(null)}
          onSaved={() => {
            navigate(afterCreatePath("fans"), { replace: true });
          }}
        />
      )}
    </div>
  );
}
