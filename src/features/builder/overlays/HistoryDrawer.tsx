import { useEffect, useRef, useState } from "react";
import {
  CircleCheck,
  Clock,
  History as HistoryIcon,
  ListRestart,
  Redo2,
  Trash2,
  Undo2,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { Dialog } from "../../../components/ui/Dialog";
import {
  useBuilder,
  type HistoryState,
} from "../../../state/builder";

function formatStepTime(createdAt: number): string {
  if (!Number.isFinite(createdAt) || createdAt <= 0) return "Earlier session";
  return new Date(createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getStorageMessage(history: HistoryState): string {
  if (history.restoredFromSession) {
    return history.savedAt !== null
      ? `Restored from this browser's autosave (${formatStepTime(history.savedAt)}).`
      : "Restored from this browser's last session.";
  }
  if (history.savedAt !== null) {
    return `Autosaved in this browser at ${formatStepTime(history.savedAt)}.`;
  }
  if (history.savedRevision !== null) {
    return "Browser storage is unavailable, so this draft only lives in this tab.";
  }
  return "Autosave to this browser is starting…";
}

interface HistoryDrawerProps {
  onClose: () => void;
}

/**
 * Undo timeline drawer. Lists every kept step newest-first: the current state
 * carries a marker, steps ahead of the cursor (redo) are dimmed, and clicking
 * any row jumps directly to that state. Clearing keeps only the current draft.
 */
export function HistoryDrawer({ onClose }: HistoryDrawerProps) {
  const { state, dispatch } = useBuilder();
  const { history } = state;
  const [clearOpen, setClearOpen] = useState(false);
  const currentStepRef = useRef<HTMLButtonElement>(null);

  // Long timelines overflow the drawer body: bring the current step into view
  // once when the drawer mounts, without stealing focus from the dialog.
  useEffect(() => {
    currentStepRef.current?.scrollIntoView({
      block: "center",
      inline: "nearest",
    });
  }, []);

  const undoCount = history.cursor;
  const redoCount = Math.max(0, history.timeline.length - 1 - history.cursor);
  const canUndo = undoCount > 0;
  const canRedo = redoCount > 0;
  const steps = history.timeline
    .map((entry, index) => ({ entry, index }))
    .reverse();

  const restored = history.restoredFromSession;
  const storageKnown = restored || history.savedAt !== null;
  const StorageIcon = restored ? ListRestart : storageKnown ? CircleCheck : Clock;

  const clearDescription =
    `This forgets all ${Math.max(0, history.timeline.length - 1)} other ` +
    `timeline ${history.timeline.length - 1 === 1 ? "step" : "steps"} and ` +
    "keeps the current draft as a fresh starting point. Saved project files " +
    "keep their own embedded steps.";

  return (
    <>
      <Dialog
        open
        onClose={onClose}
        variant="drawer-right"
        size="sm"
        title="History"
        description="Step back to an earlier state, or jump forward again. Steps are kept in this browser until you clear them."
        icon={<HistoryIcon size={17} />}
        className="history-drawer"
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              className="history-drawer__clear"
              iconLeft={<Trash2 size={14} />}
              disabled={history.timeline.length <= 1}
              title={
                history.timeline.length <= 1
                  ? "No other steps to clear"
                  : "Keep only the current state"
              }
              onClick={() => setClearOpen(true)}
            >
              Clear history
            </Button>
            <Button variant="primary" size="sm" onClick={onClose}>
              Done
            </Button>
          </>
        }
      >
        <section className="history-status" aria-label="Session autosave">
          <p className="history-status__row">
            <StorageIcon size={14} aria-hidden="true" />
            <span>{getStorageMessage(history)}</span>
          </p>
          <p className="history-status__counts">
            {undoCount} undoable {undoCount === 1 ? "step" : "steps"} ·{" "}
            {redoCount} redo {redoCount === 1 ? "step" : "steps"} ·{" "}
            {history.timeline.length} kept
          </p>
        </section>

        <div className="history-actions">
          <Button
            variant="secondary"
            size="sm"
            iconLeft={<Undo2 size={14} />}
            disabled={!canUndo}
            onClick={() => dispatch({ type: "undo" })}
          >
            Undo
          </Button>
          <Button
            variant="secondary"
            size="sm"
            iconLeft={<Redo2 size={14} />}
            disabled={!canRedo}
            onClick={() => dispatch({ type: "redo" })}
          >
            Redo
          </Button>
        </div>

        <ol className="history-list" aria-label="Timeline steps">
          {steps.map(({ entry, index }) => {
            const isCurrent = index === history.cursor;
            const isFuture = index > history.cursor;
            return (
              <li
                key={entry.id}
                className={`history-list__item${
                  isCurrent ? " is-current" : ""
                }${isFuture ? " is-future" : ""}`}
              >
                <button
                  ref={isCurrent ? currentStepRef : undefined}
                  type="button"
                  className="history-step"
                  aria-current={isCurrent ? "step" : undefined}
                  onClick={() =>
                    dispatch({ type: "jump-history", index })
                  }
                >
                  <span className="history-step__marker" aria-hidden="true" />
                  <span className="history-step__copy">
                    <span className="history-step__label">{entry.label}</span>
                    <span className="history-step__meta">
                      {index === 0 ? "Starting point" : `Step ${index}`} ·{" "}
                      {formatStepTime(entry.createdAt)}
                    </span>
                  </span>
                  {isCurrent ? (
                    <span className="history-step__badge">Current</span>
                  ) : isFuture ? (
                    <span className="history-step__badge history-step__badge--future">
                      Redo
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
      </Dialog>

      <ConfirmDialog
        open={clearOpen}
        title="Clear undo history?"
        description={clearDescription}
        confirmLabel="Clear history"
        cancelLabel="Keep history"
        tone="danger"
        icon={<Trash2 size={17} />}
        onConfirm={() => {
          dispatch({ type: "clear-history" });
          setClearOpen(false);
        }}
        onClose={() => setClearOpen(false)}
      />
    </>
  );
}
