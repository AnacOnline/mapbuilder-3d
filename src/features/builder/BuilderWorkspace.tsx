import { useBuilder } from "../../state/builder";
import { BuilderTopBar } from "./layout/BuilderTopBar";
import { StatusBar } from "./layout/StatusBar";
import { ToolRail } from "./layout/ToolRail";
import { InspectorPanel } from "./panels/InspectorPanel";
import { ScenePanel } from "./panels/ScenePanel";
import { useBuilderShortcuts } from "./useBuilderShortcuts";
import { useTerrainGeneration } from "./useTerrainGeneration";
import { ViewportStage } from "./viewport/ViewportStage";

/**
 * Editor frame: top bar, tool rail, optional side panels, central viewport and
 * status strip. Layout rules live in styles/builder/layout.css.
 */
export function BuilderWorkspace() {
  const { state } = useBuilder();
  useBuilderShortcuts();
  useTerrainGeneration();

  return (
    <div className="builder-app">
      <BuilderTopBar />

      <div className="builder-body">
        <ToolRail />
        {state.panels.left ? <ScenePanel /> : null}
        <ViewportStage />
        {state.panels.right ? <InspectorPanel /> : null}
      </div>

      <StatusBar />
    </div>
  );
}
