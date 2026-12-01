import { useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Archive, Plus, Workflow } from "lucide-react";
import type { SalesFlow } from "../../../lib/db/schema";
import { pluralize } from "../../../lib/text";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { EmptyState } from "../../../components/ui/EmptyState";
import { SplitWorkspace } from "../../../components/layout/SplitWorkspace";
import { PageHeader } from "../../../components/layout/PageHeader";
import { cx } from "../../../lib/cx";
import { afterCreatePath } from "../../../app/navigation";
import { useFlowList } from "../hooks/useFlows";
import { FlowDetail } from "../components/FlowDetail";
import { FlowEditorDialog } from "../components/FlowEditorDialog";
import { FlowList } from "../components/FlowList";
import styles from "./FlowsPage.module.css";

export function FlowsPage() {
  const { flowId = null } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [editorTarget, setEditorTarget] = useState<{ flow: SalesFlow | null } | null>(null);

  const showArchived = searchParams.get("archived") === "1";
  const list = useFlowList(showArchived);

  function toggleArchived() {
    const next = new URLSearchParams(searchParams);
    if (showArchived) next.delete("archived");
    else next.set("archived", "1");
    setSearchParams(next, { replace: true });
  }

  function clearSelection() {
    navigate({ pathname: "/flows", search: location.search }, { replace: true });
  }

  const emptyState =
    list.totalFlows === 0 ? (
      <EmptyState
        compact
        icon={Workflow}
        title="No sales flows yet"
        description="Build a manual sequence from scripts you already use."
        action={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setEditorTarget({ flow: null })}
          >
            <Plus size={14} aria-hidden />
            New flow
          </Button>
        }
      />
    ) : (
      <EmptyState
        compact
        icon={Archive}
        title="No archived flows"
        description="Archived flows will appear here. Active flows are in the default view."
        action={
          <Button size="sm" onClick={toggleArchived}>
            Back to active flows
          </Button>
        }
      />
    );

  return (
    <div className={styles.page}>
      <PageHeader
        title="Sales flows"
        description="Arrange scripts into a manual sequence you can follow at your own pace."
        actions={
          <Button variant="primary" onClick={() => setEditorTarget({ flow: null })}>
            <Plus size={14} aria-hidden />
            New flow
          </Button>
        }
      />

      <div className={styles.toolbar}>
        <Button
          variant="ghost"
          aria-pressed={showArchived}
          className={cx(styles.toggle, showArchived && styles.toggleActive)}
          onClick={toggleArchived}
        >
          <Archive size={14} aria-hidden />
          Archived
        </Button>
        <span className={styles.hint}>
          Flows are guides, not automation. Nothing is sent from Chatter Desk.
        </span>
      </div>

      <SplitWorkspace
        listHeader={
          <>
            <span>
              {list.isLoading ? "Loading…" : pluralize(list.items.length, "flow")}
            </span>
            {showArchived && <Badge variant="outline">Archive view</Badge>}
          </>
        }
        list={
          <FlowList
            items={list.items}
            selectedId={flowId}
            isLoading={list.isLoading}
            emptyState={emptyState}
          />
        }
        detail={
          flowId ? (
            <FlowDetail key={flowId} flowId={flowId} onClearSelection={clearSelection} />
          ) : (
            <div className={styles.detailEmpty}>
              <EmptyState
                compact
                icon={Workflow}
                title="Select a sales flow"
                description="Open a flow to follow its steps, reorder them, or edit the guide."
              />
            </div>
          )
        }
      />

      {editorTarget && (
        <FlowEditorDialog
          flow={editorTarget.flow}
          onClose={() => setEditorTarget(null)}
          onSaved={() => {
            navigate(afterCreatePath("flows"), { replace: true });
          }}
        />
      )}
    </div>
  );
}
