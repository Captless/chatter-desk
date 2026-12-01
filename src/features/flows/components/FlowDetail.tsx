import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  ChevronUp,
  Copy,
  ListOrdered,
  Pencil,
  Plus,
  Trash2,
  Workflow,
} from "lucide-react";
import { copyText } from "../../../lib/clipboard";
import { formatDateTime } from "../../../lib/dates";
import { userMessage } from "../../../lib/errors";
import { deriveLabel, pluralize, truncate } from "../../../lib/text";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { EmptyState } from "../../../components/ui/EmptyState";
import { IconButton } from "../../../components/ui/IconButton";
import { useToast } from "../../../components/ui/toast-context";
import { useFlowDetail, type FlowStepRow } from "../hooks/useFlows";
import { moveFlowStep, removeFlowStep, setFlowArchived } from "../services/flows-service";
import { FlowEditorDialog } from "./FlowEditorDialog";
import { FlowStepDialog } from "./FlowStepDialog";
import styles from "./FlowDetail.module.css";

type FlowDetailProps = {
  flowId: string;
  onClearSelection: () => void;
};

export function FlowDetail({ flowId, onClearSelection }: FlowDetailProps) {
  const toast = useToast();
  const { flow, rows, isLoading } = useFlowDetail(flowId);
  const [editorOpen, setEditorOpen] = useState(false);
  const [stepTarget, setStepTarget] = useState<{ row: FlowStepRow | null } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<FlowStepRow | null>(null);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [busyStepId, setBusyStepId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className={styles.detail} aria-busy="true" aria-label="Loading sales flow">
        <div className={styles.loading}>
          <div className={`${styles.skeleton} ${styles.skeletonShort}`} />
          <div className={`${styles.skeleton} ${styles.skeletonTitle}`} />
          <div className={`${styles.skeleton} ${styles.skeletonWide}`} />
          <div className={styles.skeletonCard} />
        </div>
      </div>
    );
  }

  if (!flow) {
    return (
      <div className={styles.detail}>
        <EmptyState
          compact
          icon={Workflow}
          title="Sales flow not available"
          description="It may have been removed, or the link is out of date."
          action={<Button onClick={onClearSelection}>Back to flows</Button>}
        />
      </div>
    );
  }

  const isArchived = flow.status === "archived";

  async function restoreFlow() {
    if (!flow) return;
    try {
      await setFlowArchived(flow.id, false);
      toast.notify("Sales flow restored.", "success");
      onClearSelection();
    } catch (error) {
      toast.notify(userMessage(error, "Could not restore the sales flow."), "error");
    }
  }

  async function confirmArchive() {
    if (!flow) return;
    setArchiveBusy(true);
    try {
      await setFlowArchived(flow.id, true);
      toast.notify("Sales flow archived. Its steps are untouched.", "success");
      setArchiveConfirmOpen(false);
      onClearSelection();
    } catch (error) {
      toast.notify(userMessage(error, "Could not archive the sales flow."), "error");
      setArchiveConfirmOpen(false);
      setArchiveBusy(false);
    }
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await removeFlowStep(removeTarget.step.id);
      toast.notify("Step removed. Remaining steps were renumbered.", "success");
      setRemoveTarget(null);
    } catch (error) {
      toast.notify(userMessage(error, "Could not remove the step."), "error");
      setRemoveTarget(null);
    } finally {
      setRemoving(false);
    }
  }

  async function move(row: FlowStepRow, direction: "up" | "down") {
    setBusyStepId(row.step.id);
    try {
      await moveFlowStep(row.step.id, direction);
    } catch (error) {
      toast.notify(userMessage(error, "Could not reorder the steps."), "error");
    } finally {
      setBusyStepId(null);
    }
  }

  async function copyStep(row: FlowStepRow) {
    const text = row.script?.text;
    if (!text) return;
    try {
      await copyText(text);
      toast.notify("Step text copied to clipboard.", "success");
    } catch (error) {
      toast.notify(userMessage(error, "Could not copy to the clipboard."), "error");
    }
  }

  return (
    <div className={styles.detail}>
      <div className={styles.topRow}>
        <div className={styles.identity}>
          <div className={styles.badges}>
            <Badge variant="accent">Sales flow</Badge>
            {isArchived && <Badge variant="warning">Archived</Badge>}
          </div>
          <h2 className={styles.title}>{flow.name}</h2>
          <p className={styles.meta}>
            {pluralize(rows.length, "step")} · Updated {formatDateTime(flow.updatedAt)}
          </p>
        </div>

        <div className={styles.actions}>
          <Button size="sm" onClick={() => setEditorOpen(true)}>
            <Pencil size={14} aria-hidden />
            Edit
          </Button>
          {isArchived ? (
            <Button size="sm" onClick={() => void restoreFlow()}>
              <ArchiveRestore size={14} aria-hidden />
              Restore
            </Button>
          ) : (
            <IconButton
              label="Archive sales flow"
              onClick={() => setArchiveConfirmOpen(true)}
            >
              <Archive size={16} aria-hidden />
            </IconButton>
          )}
        </div>
      </div>

      {flow.description && (
        <section className={styles.descriptionCard} aria-label="Flow description">
          <span className={styles.cardLabel}>Description</span>
          <p className={styles.descriptionText}>{flow.description}</p>
        </section>
      )}

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h3 className={styles.sectionTitle}>
            Steps
            <Badge variant="outline">{rows.length}</Badge>
          </h3>
          {!isArchived && (
            <Button size="sm" onClick={() => setStepTarget({ row: null })}>
              <Plus size={14} aria-hidden />
              Add step
            </Button>
          )}
        </div>

        {isArchived && (
          <p className={styles.notice}>
            This flow is archived. Its steps are read-only; restore it to make changes.
          </p>
        )}

        {rows.length === 0 ? (
          <EmptyState
            compact
            icon={ListOrdered}
            title="No steps yet"
            description="Add existing scripts here to build a manual sales sequence."
            action={
              !isArchived ? (
                <Button size="sm" onClick={() => setStepTarget({ row: null })}>
                  <Plus size={14} aria-hidden />
                  Add first step
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ol className={styles.steps}>
            {rows.map((row, index) => {
              const { step, script } = row;
              const unavailable = !script;
              const currentText = script?.text ?? null;
              const busy = busyStepId === step.id;

              return (
                <li key={step.id} className={styles.stepCard}>
                  <div className={styles.stepTop}>
                    <span className={styles.stepLabel}>
                      <span className={styles.stepNumber}>{index + 1}</span>
                      Step {index + 1}
                    </span>
                    {!isArchived && (
                      <div className={styles.stepActions}>
                        <IconButton
                          label={`Move step ${index + 1} up`}
                          size="sm"
                          disabled={busy || index === 0}
                          onClick={() => void move(row, "up")}
                        >
                          <ChevronUp size={14} aria-hidden />
                        </IconButton>
                        <IconButton
                          label={`Move step ${index + 1} down`}
                          size="sm"
                          disabled={busy || index === rows.length - 1}
                          onClick={() => void move(row, "down")}
                        >
                          <ChevronDown size={14} aria-hidden />
                        </IconButton>
                        <IconButton
                          label={`Edit step ${index + 1}`}
                          size="sm"
                          onClick={() => setStepTarget({ row })}
                        >
                          <Pencil size={14} aria-hidden />
                        </IconButton>
                        <IconButton
                          label={`Remove step ${index + 1}`}
                          size="sm"
                          onClick={() => setRemoveTarget(row)}
                        >
                          <Trash2 size={14} aria-hidden />
                        </IconButton>
                      </div>
                    )}
                  </div>

                  <div className={styles.sourceRow}>
                    {script ? (
                      <Link className={styles.sourceLink} to={`/scripts/${script.id}`}>
                        {deriveLabel(script.text, 100)}
                      </Link>
                    ) : (
                      <span className={styles.missing}>Unavailable script</span>
                    )}
                    {script?.status === "archived" && (
                      <Badge variant="warning">Archived script</Badge>
                    )}
                    {unavailable && script && (
                      <Badge variant="warning">Unavailable reference</Badge>
                    )}
                  </div>

                  <p className={styles.sourceMeta}>
                    Script
                    {step.instruction && (
                      <span className={styles.instructionFlag}>Instruction attached</span>
                    )}
                  </p>

                  {currentText ? (
                    <p className={styles.sourceText}>{truncate(currentText, 260)}</p>
                  ) : (
                    <p className={styles.missingText}>
                      The referenced script cannot be found. Remove this step or replace it.
                    </p>
                  )}

                  {step.instruction && (
                    <div className={styles.instructionBox}>
                      <span className={styles.cardLabel}>Instruction</span>
                      <span>{step.instruction}</span>
                    </div>
                  )}

                  <div className={styles.stepFooter}>
                    <button
                      type="button"
                      className={styles.copyAction}
                      disabled={!currentText}
                      onClick={() => void copyStep(row)}
                    >
                      <Copy size={13} aria-hidden />
                      Copy step text
                    </button>
                    {script && (
                      <Link className={styles.openLink} to={`/scripts/${script.id}`}>
                        Open script
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {editorOpen && <FlowEditorDialog flow={flow} onClose={() => setEditorOpen(false)} />}

      {stepTarget && (
        <FlowStepDialog
          flowId={flowId}
          row={stepTarget.row}
          onClose={() => setStepTarget(null)}
        />
      )}

      <ConfirmDialog
        open={removeTarget !== null}
        title="Remove this step?"
        description="Only this step is removed from the flow. The script and its usage history stay untouched."
        confirmLabel="Remove step"
        onConfirm={() => void confirmRemove()}
        onCancel={() => setRemoveTarget(null)}
        busy={removing}
        destructive
      />

      <ConfirmDialog
        open={archiveConfirmOpen}
        title="Archive this sales flow?"
        description="It leaves the active flow list. Its steps and the scripts they reference are untouched."
        confirmLabel="Archive flow"
        onConfirm={() => void confirmArchive()}
        onCancel={() => setArchiveConfirmOpen(false)}
        busy={archiveBusy}
        destructive
      />
    </div>
  );
}
