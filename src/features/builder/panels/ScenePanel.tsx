import { ChevronLeft, Eye, EyeOff, Layers } from "lucide-react";
import { IconButton } from "../../../components/ui/IconButton";
import { useBuilder } from "../../../state/builder";
import { OBJECT_KIND_ICONS } from "../objectCatalog";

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
            <span className="panel-count">{state.objects.length}</span>
          </div>

          {state.objects.length === 0 ? (
            <div className="outliner-empty">
              <span className="outliner-empty__icon" aria-hidden="true">
                <Layers size={18} />
              </span>
              <p className="outliner-empty__title">No objects yet</p>
              <p className="outliner-empty__text">
                Pick the plane or shape tool, then click the ground to place
                your first piece.
              </p>
            </div>
          ) : (
            <ul className="outliner" aria-label="Scene objects">
              {state.objects.map((object) => {
                const isSelected = state.selectedId === object.id;
                const KindIcon = OBJECT_KIND_ICONS[object.kind];
                const rowClass = [
                  "outliner-row",
                  isSelected ? "is-selected" : null,
                  object.visible ? null : "is-hidden",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <li key={object.id} className={rowClass}>
                    <button
                      type="button"
                      className="outliner-row__main"
                      aria-pressed={isSelected}
                      title={object.name}
                      onClick={() =>
                        dispatch({ type: "select-object", id: object.id })
                      }
                    >
                      <span className="outliner-row__icon" aria-hidden="true">
                        <KindIcon size={14} strokeWidth={2} />
                      </span>
                      <span className="outliner-row__name">{object.name}</span>
                      <span
                        className={`color-dot color-dot--${object.color}`}
                        aria-hidden="true"
                      />
                    </button>
                    <IconButton
                      label={
                        object.visible
                          ? `Hide ${object.name}`
                          : `Show ${object.name}`
                      }
                      icon={
                        object.visible ? (
                          <Eye size={14} />
                        ) : (
                          <EyeOff size={14} />
                        )
                      }
                      size="sm"
                      className="outliner-row__eye"
                      onClick={() =>
                        dispatch({
                          type: "toggle-object-visibility",
                          id: object.id,
                        })
                      }
                    />
                  </li>
                );
              })}
            </ul>
          )}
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
              <dt>Objects</dt>
              <dd>{state.objects.length}</dd>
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
