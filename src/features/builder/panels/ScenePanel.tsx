import { ChevronLeft, Layers } from "lucide-react";
import { IconButton } from "../../../components/ui/IconButton";
import { useBuilder } from "../../../state/builder";

/** Left utility panel: scene outliner and project facts (Blender-style). */
export function ScenePanel() {
  const { state, dispatch } = useBuilder();

  return (
    <aside className="side-panel scene-panel" aria-label="Scene panel">
      <div className="panel-header">
        <span className="panel-header__title">
          <Layers size={15} aria-hidden="true" />
          Scene
        </span>
        <IconButton
          label="Hide scene panel"
          icon={<ChevronLeft size={16} />}
          size="sm"
          onClick={() => dispatch({ type: "toggle-panel", panel: "left" })}
        />
      </div>

      <div className="panel-body">
        <section className="panel-section" aria-labelledby="outliner-heading">
          <div className="panel-section__header">
            <span id="outliner-heading">Outliner</span>
            <span className="panel-count">0</span>
          </div>

          <div className="outliner-empty">
            <span className="outliner-empty__icon" aria-hidden="true">
              <Layers size={18} />
            </span>
            <p className="outliner-empty__title">No objects yet</p>
            <p className="outliner-empty__text">
              Shapes and planes you add will appear here.
            </p>
          </div>
        </section>

        <section className="panel-section" aria-labelledby="project-heading">
          <div className="panel-section__header">
            <span id="project-heading">Project</span>
          </div>
          <dl className="panel-facts">
            <div className="panel-facts__row">
              <dt>Name</dt>
              <dd>{state.projectName}</dd>
            </div>
            <div className="panel-facts__row">
              <dt>Renderer</dt>
              <dd>Three.js</dd>
            </div>
            <div className="panel-facts__row">
              <dt>Storage</dt>
              <dd>This browser</dd>
            </div>
          </dl>
        </section>

        <p className="panel-hint">
          Everything is generated locally. Nothing leaves this device unless
          you export it.
        </p>
      </div>

      <div className="panel-footer">
        <span className="panel-footer__dot" aria-hidden="true" />
        Local draft · not shared
      </div>
    </aside>
  );
}
