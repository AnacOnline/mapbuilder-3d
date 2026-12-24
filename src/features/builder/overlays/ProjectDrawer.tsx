import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Box,
  ChevronRight,
  CircleCheck,
  FilePlus2,
  FileUp,
  FolderOpen,
  Keyboard,
  LayoutGrid,
  Mountain,
  Save,
  SlidersHorizontal,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { Dialog } from "../../../components/ui/Dialog";
import {
  getProjectFileName,
  parseProjectFile,
  PROJECT_FILE_EXTENSION,
  ProjectFileError,
  serializeProject,
  type ProjectFile,
} from "../../../project/projectFile";
import {
  DEFAULT_EXTRUDE_HEIGHT,
  DEFAULT_PROJECT_NAME,
  MAX_PROJECT_NAME_LENGTH,
  flushBuilderSession,
  useBuilder,
  type BuilderState,
  type InspectorTab,
} from "../../../state/builder";
import { DEFAULT_TERRAIN_SETTINGS } from "../../../terrain";
import { downloadBlob, formatBytes } from "../../../utils/download";
import { WORLD_DEFAULT_GRID_SIZE, summarizeWorld } from "../../../world";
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
    tab: "world",
    title: "Tile world",
    description: "Starter layouts, tile brushes and grid size",
    icon: LayoutGrid,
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

/** Guard against opening absurdly large (or unrelated) files by mistake. */
const MAX_PROJECT_FILE_BYTES = 5 * 1024 * 1024;

interface FileFeedback {
  tone: "success" | "error";
  message: string;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * Whether the draft contains anything the user would miss after a load.
 * Display preferences such as grid visibility are ignored because loading a
 * project keeps them, while scene, tool and terrain settings are replaced.
 */
function hasDraftWork(state: BuilderState): boolean {
  const { terrain, world } = state;
  return (
    state.objects.length > 0 ||
    state.history.timeline.length > 1 ||
    state.history.cursor > 0 ||
    state.projectName !== DEFAULT_PROJECT_NAME ||
    state.activeShape !== "box" ||
    state.extrudeHeight !== DEFAULT_EXTRUDE_HEIGHT ||
    world.gridSize !== WORLD_DEFAULT_GRID_SIZE ||
    world.characters.length > 0 ||
    world.cells.some((kind) => kind !== "void") ||
    !terrain.enabled ||
    terrain.settings.preset !== DEFAULT_TERRAIN_SETTINGS.preset ||
    terrain.settings.seed !== DEFAULT_TERRAIN_SETTINGS.seed ||
    terrain.settings.heightScale !== DEFAULT_TERRAIN_SETTINGS.heightScale
  );
}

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
  // Undo / redo, new project or opening a file can replace the project name
  // while this drawer stays mounted; mirror it into the rename field.
  const [syncedProjectName, setSyncedProjectName] = useState(state.projectName);
  if (state.projectName !== syncedProjectName) {
    setSyncedProjectName(state.projectName);
    setDraftName(state.projectName);
  }
  const [fileFeedback, setFileFeedback] = useState<FileFeedback | null>(null);
  const [readingFile, setReadingFile] = useState(false);
  const [pendingProject, setPendingProject] = useState<ProjectFile | null>(
    null,
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const trimmedName = draftName.trim();
  const canRename =
    trimmedName.length > 0 && trimmedName !== state.projectName;

  const selected =
    state.objects.find((object) => object.id === state.selectedId) ?? null;
  const activeTool = getToolById(state.activeTool);
  const tileCount = summarizeWorld(state.world.cells).tiles;

  const handleRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trimmedName) return;
    if (trimmedName !== state.projectName) {
      dispatch({ type: "rename-project", name: trimmedName });
    }
    setDraftName(trimmedName);
  };

  const handleSaveProject = () => {
    const savedAt = flushBuilderSession(state);
    dispatch({
      type: "mark-session-saved",
      savedAt,
      revision: state.history.revision,
    });
    const fileName = getProjectFileName(state.projectName);
    const blob = new Blob([serializeProject(state)], {
      type: "application/json",
    });
    downloadBlob(blob, fileName);
    setFileFeedback({
      tone: "success",
      message: `Saved ${fileName} · ${formatBytes(blob.size)}`,
    });
  };

  const applyProject = (project: ProjectFile) => {
    // Terrain heightfields are regenerated by the worker from the saved
    // settings; the reducer also resets the selection, tool and inspector tab.
    // Recent steps embedded in the file seed the undo timeline when present.
    dispatch({
      type: "load-project",
      project,
      history: project.history ?? null,
    });
    setPendingProject(null);
    onClose();
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset the input so choosing the same file again fires another change.
    event.target.value = "";
    if (!file) return;

    setFileFeedback(null);
    setReadingFile(true);
    try {
      if (file.size > MAX_PROJECT_FILE_BYTES) {
        throw new ProjectFileError(
          "That file is larger than 5 MB and does not look like a Map Builder 3D project.",
        );
      }
      const text = await file.text();
      const project = parseProjectFile(text);
      if (hasDraftWork(state)) {
        setPendingProject(project);
      } else {
        applyProject(project);
      }
    } catch (error) {
      setFileFeedback({
        tone: "error",
        message: getErrorMessage(
          error,
          "That project file could not be opened.",
        ),
      });
    } finally {
      setReadingFile(false);
    }
  };

  const openInspectorTab = (tab: InspectorTab) => {
    dispatch({ type: "set-inspector-tab", tab });
    dispatch({ type: "set-panel", panel: "right", open: true });
    onClose();
  };

  const replaceDescription = pendingProject
    ? `Opening “${pendingProject.projectName}” replaces your current draft${
        state.objects.length > 0
          ? ` (${state.objects.length} ${
              state.objects.length === 1 ? "object" : "objects"
            })`
          : ""
      } and its undo history. Save the current project first if you want to keep it.`
    : "";

  return (
    <>
      <Dialog
        open
        onClose={onClose}
        variant="drawer-right"
        size="sm"
        title="Project"
        description="Save, open or rename this draft, or jump to a workspace panel."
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
        <section className="dialog-section" aria-labelledby="project-file-heading">
          <h3 id="project-file-heading" className="dialog-section__title">
            Project file
          </h3>
          <div className="project-file-actions">
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<Save size={15} />}
              onClick={handleSaveProject}
            >
              Save project
            </Button>
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<FileUp size={15} />}
              disabled={readingFile}
              onClick={() => fileInputRef.current?.click()}
            >
              {readingFile ? "Reading…" : "Open project…"}
            </Button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(event) => {
              void handleFileChange(event);
            }}
          />
          <p className="project-file-hint">
            One {PROJECT_FILE_EXTENSION} file keeps your objects, shapes, tile
            world, characters, tool settings, terrain seed and recent undo
            steps. Opening a project rebuilds its terrain from those settings.
          </p>
          {fileFeedback ? (
            <p
              className={`project-feedback${
                fileFeedback.tone === "error" ? " project-feedback--error" : ""
              }`}
              role={fileFeedback.tone === "error" ? "alert" : "status"}
            >
              {fileFeedback.tone === "error" ? (
                <TriangleAlert size={14} aria-hidden="true" />
              ) : (
                <CircleCheck size={14} aria-hidden="true" />
              )}
              <span>{fileFeedback.message}</span>
            </p>
          ) : null}
        </section>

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
              <dt>Tiles</dt>
              <dd>
                {tileCount} on {state.world.gridSize} × {state.world.gridSize}
              </dd>
            </div>
            <div className="panel-facts__row">
              <dt>Characters</dt>
              <dd>{state.world.characters.length}</dd>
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
              <dt>History</dt>
              <dd>
                {state.history.cursor}{" "}
                {state.history.cursor === 1 ? "step" : "steps"} back ·{" "}
                {Math.max(0, state.history.timeline.length - 1 - state.history.cursor)}{" "}
                redo
              </dd>
            </div>
            <div className="panel-facts__row">
              <dt>Storage</dt>
              <dd>
                {state.history.savedAt === null
                  ? "This tab only"
                  : "Autosaved in this browser"}
              </dd>
            </div>
          </dl>
        </section>
      </Dialog>

      <ConfirmDialog
        open={pendingProject !== null}
        title="Open this project?"
        description={replaceDescription}
        confirmLabel="Open project"
        cancelLabel="Keep draft"
        tone="danger"
        icon={<FolderOpen size={17} />}
        onConfirm={() => {
          if (pendingProject) applyProject(pendingProject);
        }}
        onClose={() => setPendingProject(null)}
      />
    </>
  );
}
