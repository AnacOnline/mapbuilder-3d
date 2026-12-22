import { useBuilder } from "../../../state/builder";
import { getToolById } from "../tools";

/** Thin status strip along the bottom of the workspace. */
export function StatusBar() {
  const { state } = useBuilder();
  const activeTool = getToolById(state.activeTool);

  return (
    <footer className="builder-statusbar">
      <div className="builder-statusbar__group">
        <span className="builder-statusbar__dot" aria-hidden="true" />
        <span>Ready</span>
        <span className="builder-statusbar__sep" aria-hidden="true" />
        <span>Tool: {activeTool.label}</span>
      </div>

      <div className="builder-statusbar__group builder-statusbar__group--hints">
        <span>Orbit: drag</span>
        <span>Pan: right-drag</span>
        <span>Zoom: scroll</span>
      </div>

      <div className="builder-statusbar__group">
        <span>Grid: {state.viewport.showGrid ? "On" : "Off"}</span>
        <span className="builder-statusbar__sep" aria-hidden="true" />
        <span>Local draft</span>
      </div>
    </footer>
  );
}
