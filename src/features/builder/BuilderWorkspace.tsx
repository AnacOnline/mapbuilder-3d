import { useRef } from "react";
import { useBuilder } from "../../state/builder";
import { BuilderTopBar } from "./layout/BuilderTopBar";
import { StatusBar } from "./layout/StatusBar";
import { ToolRail } from "./layout/ToolRail";
import { InspectorPanel } from "./panels/InspectorPanel";
import { ScenePanel } from "./panels/ScenePanel";
import { useBuilderShortcuts } from "./useBuilderShortcuts";
import { useTerrainGeneration } from "./useTerrainGeneration";
import { ViewportStage, type ViewportMemory } from "./viewport/ViewportStage";
import { World2DStage } from "./viewport/World2DStage";

/**
 * Editor frame: top bar, tool rail, optional side panels, central viewport and
 * status strip. Layout rules live in styles/builder/layout.css.
 */
export function BuilderWorkspace() {
  const { state } = useBuilder();
  useBuilderShortcuts();
  useTerrainGeneration();

  // The 3D stage unmounts while the 2D map is open; remember its camera pose
  // and framed world token so toggling back lands where the user left off.
  // The token starts at 0 so a session restored with tiles, a resized grid or
  // terrain off (focusToken 1) frames the world on its first mount; a fresh
  // workspace uses token 0 and keeps the default island view.
  const viewportMemoryRef = useRef<ViewportMemory>({
    pose: null,
    seenFocusToken: 0,
    explorePose: null,
  });

  return (
    <div className="builder-app">
      <BuilderTopBar />

      <div className="builder-body">
        <ToolRail />
        {state.panels.left ? <ScenePanel /> : null}
        {state.viewMode === "2d" ? (
          <World2DStage />
        ) : (
          <ViewportStage memoryRef={viewportMemoryRef} />
        )}
        {state.panels.right ? <InspectorPanel /> : null}
      </div>

      <StatusBar />
    </div>
  );
}
