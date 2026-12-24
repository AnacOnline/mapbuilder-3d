import { useState } from "react";
import {
  ArrowLeft,
  Download,
  FilePlus2,
  History as HistoryIcon,
  Menu,
  PanelLeft,
  PanelRight,
  Redo2,
  Undo2,
} from "lucide-react";
import { Badge, type BadgeTone } from "../../../components/ui/Badge";
import { Button, ButtonLink } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { IconButton } from "../../../components/ui/IconButton";
import { Logo } from "../../../components/ui/Logo";
import { useBuilder } from "../../../state/builder";
import { summarizeWorld } from "../../../world";
import { ExportDialog } from "../overlays/ExportDialog";
import { HistoryDrawer } from "../overlays/HistoryDrawer";
import { ProjectDrawer } from "../overlays/ProjectDrawer";

/** Top bar of the editor: project menu, undo/redo, panel toggles and exit. */
export function BuilderTopBar() {
  const { state, dispatch } = useBuilder();
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const { history } = state;
  const tileCount = summarizeWorld(state.world.cells).tiles;
  const characterCount = state.world.characters.length;
  const hasDraft =
    state.objects.length > 0 ||
    tileCount > 0 ||
    characterCount > 0 ||
    history.timeline.length > 1 ||
    history.cursor > 0;

  const canUndo = history.cursor > 0;
  const canRedo = history.cursor < history.timeline.length - 1;
  const undoLabel = history.timeline[history.cursor]?.label ?? "last edit";
  const redoLabel = history.timeline[history.cursor + 1]?.label ?? "next edit";
  const undoTitle = canUndo
    ? `Undo ${undoLabel} (Ctrl+Z)`
    : "Nothing to undo (Ctrl+Z)";
  const redoTitle = canRedo
    ? `Redo ${redoLabel} (Ctrl+Shift+Z)`
    : "Nothing to redo (Ctrl+Shift+Z)";

  let sessionLabel = "Local draft";
  let sessionTone: BadgeTone = "neutral";
  if (history.restoredFromSession) {
    sessionLabel = "Restored";
    sessionTone = "teal";
  } else if (history.savedAt !== null) {
    if (history.savedRevision === history.revision) {
      sessionLabel = "Saved locally";
      sessionTone = "moss";
    } else {
      sessionLabel = "Saving…";
      sessionTone = "accent";
    }
  }

  const openProjectMenu = () => setProjectMenuOpen(true);

  const requestNewProject = () => {
    setProjectMenuOpen(false);

    if (!hasDraft) {
      dispatch({ type: "new-project" });
      return;
    }

    setNewProjectOpen(true);
  };

  const confirmNewProject = () => {
    dispatch({ type: "new-project" });
    setNewProjectOpen(false);
  };

  const draftParts = [
    state.objects.length > 0
      ? `${state.objects.length} ${
          state.objects.length === 1 ? "object" : "objects"
        }`
      : null,
    tileCount > 0
      ? `${tileCount} ${tileCount === 1 ? "tile" : "tiles"}`
      : null,
    characterCount > 0
      ? `${characterCount} ${
          characterCount === 1 ? "character" : "characters"
        }`
      : null,
  ].filter((part): part is string => part !== null);

  const newProjectDescription =
    draftParts.length > 0
      ? `This removes ${draftParts.join(", ")} from “${state.projectName}”, clears its undo history and resets the workspace. This can't be undone.`
      : `This clears the undo history of “${state.projectName}” and resets the workspace. This can't be undone.`;

  return (
    <>
      <header className="builder-topbar">
        <div className="builder-topbar__group">
          <Logo markOnly to="/" className="builder-topbar__logo" />
          <span className="builder-topbar__divider" aria-hidden="true" />
          <div className="builder-topbar__project">
            <span className="builder-topbar__name" title={state.projectName}>
              {state.projectName}
            </span>
            <Badge className="builder-topbar__badge" tone={sessionTone}>
              {sessionLabel}
            </Badge>
          </div>
          <IconButton
            label="Open project menu"
            icon={<Menu size={17} />}
            size="sm"
            aria-haspopup="dialog"
            aria-expanded={projectMenuOpen}
            onClick={openProjectMenu}
          />
        </div>

        <div className="builder-topbar__group">
          <div
            className="builder-topbar__history"
            role="group"
            aria-label="Edit history"
          >
            <IconButton
              label="Undo"
              title={undoTitle}
              icon={<Undo2 size={16} />}
              size="sm"
              disabled={!canUndo}
              onClick={() => dispatch({ type: "undo" })}
            />
            <IconButton
              label="Redo"
              title={redoTitle}
              icon={<Redo2 size={16} />}
              size="sm"
              disabled={!canRedo}
              onClick={() => dispatch({ type: "redo" })}
            />
            <IconButton
              label="Open history timeline"
              title="History timeline"
              icon={<HistoryIcon size={16} />}
              size="sm"
              pressed={historyOpen}
              active={historyOpen}
              onClick={() => setHistoryOpen(true)}
            />
          </div>
          <span className="builder-topbar__divider" aria-hidden="true" />
          <IconButton
            label={state.panels.left ? "Hide scene panel" : "Show scene panel"}
            icon={<PanelLeft size={17} />}
            pressed={state.panels.left}
            active={state.panels.left}
            size="sm"
            onClick={() => dispatch({ type: "toggle-panel", panel: "left" })}
          />
          <IconButton
            label={
              state.panels.right
                ? "Hide properties panel"
                : "Show properties panel"
            }
            icon={<PanelRight size={17} />}
            pressed={state.panels.right}
            active={state.panels.right}
            size="sm"
            onClick={() => dispatch({ type: "toggle-panel", panel: "right" })}
          />
          <span className="builder-topbar__divider" aria-hidden="true" />
          <Button
            variant="primary"
            size="sm"
            className="builder-topbar__export"
            iconLeft={<Download size={15} />}
            aria-label="Export"
            title="Export"
            onClick={() => setExportOpen(true)}
          >
            <span className="builder-topbar__label">Export</span>
          </Button>
          <ButtonLink
            to="/"
            variant="ghost"
            size="sm"
            className="builder-topbar__overview"
            iconLeft={<ArrowLeft size={15} />}
            aria-label="Back to overview"
            title="Back to overview"
          >
            <span className="builder-topbar__label">Overview</span>
          </ButtonLink>
        </div>
      </header>

      {projectMenuOpen ? (
        <ProjectDrawer
          onClose={() => setProjectMenuOpen(false)}
          onRequestNewProject={requestNewProject}
        />
      ) : null}

      {historyOpen ? (
        <HistoryDrawer onClose={() => setHistoryOpen(false)} />
      ) : null}

      {exportOpen ? (
        <ExportDialog onClose={() => setExportOpen(false)} />
      ) : null}

      <ConfirmDialog
        open={newProjectOpen}
        title="Start a new project?"
        description={newProjectDescription}
        confirmLabel="New project"
        cancelLabel="Keep working"
        tone="danger"
        icon={<FilePlus2 size={17} />}
        onConfirm={confirmNewProject}
        onClose={() => setNewProjectOpen(false)}
      />
    </>
  );
}
