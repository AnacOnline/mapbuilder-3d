import { ToggleSwitch } from "../../../components/ui/ToggleSwitch";
import { useBuilder } from "../../../state/builder";

/** Viewport display settings shown in the Properties panel. */
export function ViewSettingsTab() {
  const { state, dispatch } = useBuilder();
  const { viewport } = state;

  const updateSetting = (
    key: keyof typeof viewport,
    value: boolean,
  ) => {
    dispatch({ type: "set-viewport-setting", key, value });
  };

  return (
    <div className="tab-pane">
      <section className="panel-section" aria-labelledby="display-heading">
        <div className="panel-section__header">
          <span id="display-heading">Viewport display</span>
        </div>

        <div className="toggle-list">
          <ToggleSwitch
            label="Grid"
            description="Ground reference grid"
            checked={viewport.showGrid}
            onChange={(value) => updateSetting("showGrid", value)}
          />
          <ToggleSwitch
            label="Axes"
            description="World-orientation helper"
            checked={viewport.showAxes}
            onChange={(value) => updateSetting("showAxes", value)}
          />
          <ToggleSwitch
            label="Wireframe"
            description="Show mesh edges only"
            checked={viewport.wireframe}
            onChange={(value) => updateSetting("wireframe", value)}
          />
        </div>
      </section>

      <section className="panel-section" aria-labelledby="camera-heading">
        <div className="panel-section__header">
          <span id="camera-heading">Camera</span>
        </div>
        <dl className="panel-facts">
          <div className="panel-facts__row">
            <dt>Projection</dt>
            <dd>Perspective</dd>
          </div>
          <div className="panel-facts__row">
            <dt>Controls</dt>
            <dd>Orbit</dd>
          </div>
        </dl>
      </section>

      <p className="panel-hint">
        Display options affect the live viewport only. Export settings stay
        separate so preview helpers never end up in your files.
      </p>
    </div>
  );
}
