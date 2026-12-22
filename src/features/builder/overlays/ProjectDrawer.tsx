import { useState, type FormEvent } from "react";
import {
  Box,
  ChevronRight,
  FilePlus2,
  FolderOpen,
  Keyboard,
  Mountain,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import {
  MAX_PROJECT_NAME_LENGTH,
  useBuilder,
  type InspectorTab,
} from "../../../state/builder";
import { getToolById } from "../tools";

interface WorkspaceLink {
  tab: InspectorTab;
  title: string;
  description: string;
  icon: LucideIcon;
}

const WORKSPACE_LINKS: WorkspaceLink[] = [
  {
    tab: "view",
    title: "View settings",
    description: "Grid, axes and wireframe display",
    icon: SlidersHorizontal,
  },
  {
    tab: "terrain",
    title: "Terrain generator",
    description: "Presets, seed, relief and heightfield stats",
    icon: Mountain,
  },
  {
    tab: "object",
    title: "Object inspector",
    description: "Transform, size and colour of the selection",
    icon: Box,
  },
  {
    tab: "guide",
    title: "Guide & shortcuts",
    description: "Keyboard map, navigation and tools",
    icon: Keyboard,
  },
];

interface ProjectDrawerProps {
  onClose: () => void;
  onRequestNewProject: () => void;
}

/**
 * Side drawer opened from the builder top bar. Built on the same Dialog
 * primitive as the landing navigation drawer and confirmation modals.
 */
export function ProjectDrawer({
  onClose,
  onRequestNewProject,
}: ProjectDrawerProps) {
  const { state, dispatch } = useBuilder();
  const [draftName, setDraftName] = useState(state.projectName);

  const trimmedName = draftName.trim();
  const canRename =
    trimmedName.length > 0 && trimmedName !== state.projectName;

  const selected =
    state.objects.find((object) => object.id === state.selectedId) ?? null;
  const activeTool = getToolById(state.activeTool);

  const handleRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trimmedName) return;
    if (trimmedName !== state.projectName) {
      dispatch({ type: "rename-project", name: trimmedName });
    }
    setDraftName(trimmedName);
  };

  const openInspectorTab = (tab: InspectorTab) => {
    dispatch({ type: "set-inspector-tab", tab });
    dispatch({ type: "set-panel", panel: "right", open: true });
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      variant="drawer-right"
      size="sm"
      title="Project"
      description="Rename this draft or jump to a workspace panel."
      icon={<FolderOpen size={17} />}
      footer={
        <>
          <Button
            variant="secondary"
            size="sm"
            iconLeft={<FilePlus2 size={15} />}
            onClick={onRequestNewProject}
          >
            New project
          </Button>
          <Button variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <section className="dialog-section" aria-labelledby="project-name-heading">
        <h3 id="project-name-heading" className="dialog-section__title">
          Project name
        </h3>
        <form className="project-rename" onSubmit={handleRename}>
          <input
            className="text-field"
            type="text"
            aria-label="Project name"
            placeholder="Untitled terrain"
            maxLength={MAX_PROJECT_NAME_LENGTH}
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
          />
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            disabled={!canRename}
          >
            Rename
          </Button>
        </form>
      </section>

      <section className="dialog-section" aria-labelledby="workspace-heading">
        <h3 id="workspace-heading" className="dialog-section__title">
          Workspace
        </h3>
        <nav className="drawer-nav" aria-label="Workspace panels">
          {WORKSPACE_LINKS.map((link) => {
            const Icon = link.icon;

            return (
              <button
                key={link.tab}
                type="button"
                className="drawer-nav__item"
                onClick={() => openInspectorTab(link.tab)}
              >
                <span className="drawer-nav__icon" aria-hidden="true">
                  <Icon size={16} strokeWidth={2} />
                </span>
                <span className="drawer-nav__copy">
                  <span className="drawer-nav__title">{link.title}</span>
                  <span className="drawer-nav__desc">{link.description}</span>
                </span>
                <ChevronRight
                  size={15}
                  className="drawer-nav__chevron"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </nav>
      </section>

      <section className="dialog-section" aria-labelledby="draft-heading">
        <h3 id="draft-heading" className="dialog-section__title">
          Draft
        </h3>
        <dl className="panel-facts">
          <div className="panel-facts__row">
            <dt>Objects</dt>
            <dd>{state.objects.length}</dd>
          </div>
          <div className="panel-facts__row">
            <dt>Selected</dt>
            <dd>{selected ? selected.name : "None"}</dd>
          </div>
          <div className="panel-facts__row">
            <dt>Active tool</dt>
            <dd>{activeTool.label}</dd>
          </div>
          <div className="panel-facts__row">
            <dt>Storage</dt>
            <dd>This browser</dd>
          </div>
        </dl>
      </section>
    </Dialog>
  );
}
