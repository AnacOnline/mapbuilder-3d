import { useState } from "react";
import {
  ArrowLeft,
  Download,
  FilePlus2,
  Menu,
  PanelLeft,
  PanelRight,
} from "lucide-react";
import { Badge } from "../../../components/ui/Badge";
import { Button, ButtonLink } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { IconButton } from "../../../components/ui/IconButton";
import { Logo } from "../../../components/ui/Logo";
import { useBuilder } from "../../../state/builder";
import { summarizeWorld } from "../../../world";
import { ExportDialog } from "../overlays/ExportDialog";
import { ProjectDrawer } from "../overlays/ProjectDrawer";

/** Top bar of the editor: identity, project menu, panel toggles and exit. */
export function BuilderTopBar() {
  const { state, dispatch } = useBuilder();
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const tileCount = summarizeWorld(state.world.cells).tiles;
  const characterCount = state.world.characters.length;
  const hasDraft =
    state.objects.length > 0 || tileCount > 0 || characterCount > 0;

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
    `This removes ${draftParts.join(", ")} from “${state.projectName}” ` +
    "and resets the workspace. This can't be undone.";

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
            <Badge className="builder-topbar__badge">Local draft</Badge>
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
            iconLeft={<Download size={15} />}
            onClick={() => setExportOpen(true)}
          >
            Export
          </Button>
          <ButtonLink
            to="/"
            variant="ghost"
            size="sm"
            iconLeft={<ArrowLeft size={15} />}
          >
            Overview
          </ButtonLink>
        </div>
      </header>

      {projectMenuOpen ? (
        <ProjectDrawer
          onClose={() => setProjectMenuOpen(false)}
          onRequestNewProject={requestNewProject}
        />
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
