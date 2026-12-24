import {
  useBuilder,
  type BuilderTool,
  type BuilderViewMode,
} from "../../../state/builder";
import { summarizeWorld } from "../../../world";
import { getToolById } from "../tools";

function getContextHints(
  tool: BuilderTool,
  viewMode: BuilderViewMode,
  exploring: boolean,
): readonly string[] {
  if (exploring) {
    return [
      "WASD / Arrows: move",
      "R: reset to entry",
      "Tab: switch explorer",
      "Esc: stop exploring",
    ];
  }

  if (viewMode === "2d") {
    return ["Drag on map: paint", "Right-drag: erase", "3D / 2D: switch view"];
  }

  switch (tool) {
    case "plane":
    case "shape":
      return ["Click ground: place", "Drag: orbit", "Right-drag: pan", "Scroll: zoom"];
    case "extrude":
      return ["Click object: select", "Extrude: Properties", "Drag: orbit"];
    case "paint":
      return ["Click or drag ground: paint", "Right-drag: pan", "Scroll: zoom", "Esc: stop painting"];
    case "move":
    case "rotate":
    case "scale":
      return ["Drag gizmo: transform", "Drag background: orbit", "Right-drag: pan"];
    default:
      return ["Click object: select", "Drag: orbit", "Right-drag: pan", "Scroll: zoom"];
  }
}

/** Thin status strip along the bottom of the workspace. */
export function StatusBar() {
  const { state } = useBuilder();
  const activeTool = getToolById(state.activeTool);
  const exploring = state.world.explore !== null;
  const hints = getContextHints(state.activeTool, state.viewMode, exploring);
  const tileCount = summarizeWorld(state.world.cells).tiles;
  const undoCount = state.history.cursor;
  const redoCount = Math.max(
    0,
    state.history.timeline.length - 1 - state.history.cursor,
  );

  return (
    <footer className="builder-statusbar">
      <div className="builder-statusbar__group">
        <span className="builder-statusbar__dot" aria-hidden="true" />
        <span>{exploring ? "Exploring" : "Ready"}</span>
        <span className="builder-statusbar__sep" aria-hidden="true" />
        <span>Tool: {exploring ? "Explore" : activeTool.label}</span>
        <span className="builder-statusbar__sep" aria-hidden="true" />
        <span
          className="builder-statusbar__history"
          title="Undo / redo steps in the history timeline"
        >
          Undo {undoCount} · Redo {redoCount}
        </span>
      </div>

      <div className="builder-statusbar__group builder-statusbar__group--hints">
        {hints.map((hint) => (
          <span key={hint}>{hint}</span>
        ))}
      </div>

      <div className="builder-statusbar__group">
        <span>Objects: {state.objects.length}</span>
        <span className="builder-statusbar__sep" aria-hidden="true" />
        <span>Tiles: {tileCount}</span>
        <span className="builder-statusbar__sep" aria-hidden="true" />
        <span>Cast: {state.world.characters.length}</span>
        <span className="builder-statusbar__sep" aria-hidden="true" />
        <span>Grid: {state.viewport.showGrid ? "On" : "Off"}</span>
      </div>
    </footer>
  );
}
