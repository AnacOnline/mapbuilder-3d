import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { Camera, Sun, TriangleAlert } from "lucide-react";
import {
  createPlacementObject,
  findLayer,
  useBuilder,
} from "../../../state/builder";
import { sampleTerrainSupportY } from "../../../terrain";
import {
  createViewportEngine,
  type GroundPoint,
  type ViewportCameraPose,
  type ViewportEngine,
} from "../../../three/viewport";
import { getExploreCharacters, getWorldBrushOption } from "../../../world";
import { getToolById } from "../tools";
import { ExploreHud } from "./ExploreHud";
import { ExploreLaunch } from "./ExploreLaunch";
import { ViewModeSwitch } from "./ViewModeSwitch";

type BrushChipStyle = CSSProperties & {
  "--brush-color": string;
  "--brush-edge": string;
};

/**
 * Camera pose and last framed world token kept by the workspace while the 3D
 * stage is unmounted in 2D view, so switching back restores the exact camera.
 * `explorePose` holds the editing pose saved when an Explore run began, so
 * leaving Explore still returns to the view the user had before playing.
 */
export interface ViewportMemory {
  pose: ViewportCameraPose | null;
  seenFocusToken: number;
  explorePose: ViewportCameraPose | null;
}

interface ViewportStageProps {
  memoryRef: RefObject<ViewportMemory>;
}

function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * React host for the Three.js canvas.
 *
 * Responsibilities are split deliberately:
 * - React owns builder state and the HTML overlay chips.
 * - src/three/viewport owns the scene, renderer, camera and controls.
 * - The effects below mount the engine once, reconcile React state onto the
 *   scene, and forward display settings. Engine gestures come back as
 *   callbacks that dispatch regular builder actions.
 */
export function ViewportStage({ memoryRef }: ViewportStageProps) {
  const { state, dispatch } = useBuilder();
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ViewportEngine | null>(null);
  // Latest state for engine callbacks, which are bound once at mount.
  const stateRef = useRef(state);
  const lastFocusTokenRef = useRef(0);
  const [initError, setInitError] = useState<string | null>(null);

  const activeTool = getToolById(state.activeTool);
  const ToolIcon = activeTool.icon;
  const explorerId = state.world.explore?.characterId ?? null;
  const isExploring = explorerId !== null;
  const isPlacing =
    !isExploring &&
    (state.activeTool === "plane" || state.activeTool === "shape");
  const isPainting = !isExploring && state.activeTool === "paint";
  const activeLayer = findLayer(state.layers, state.activeLayerId);
  const placementBlocked = activeLayer?.locked === true;
  // While exploring, the active explorer is drawn at the live Explore cell.
  const displayCharacters = useMemo(
    () => getExploreCharacters(state.world.characters, state.world.explore),
    [state.world.characters, state.world.explore],
  );
  const brush = getWorldBrushOption(state.world.brush);
  const brushChipStyle: BrushChipStyle = {
    "--brush-color": brush.color,
    "--brush-edge": brush.edgeColor,
  };
  const { showGrid, showAxes, wireframe } = state.viewport;

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Create the engine when the component mounts; dispose it on unmount.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let engine: ViewportEngine;
    try {
      engine = createViewportEngine(container, {
        onSelect: (objectId) =>
          dispatch({ type: "select-object", id: objectId }),
        onTransformCommit: (objectId, transform) =>
          dispatch({
            type: "update-object",
            id: objectId,
            changes: { ...transform },
          }),
        onLayerTransformCommit: (layerId, transform) =>
          dispatch({ type: "transform-layer", layerId, ...transform }),
        onPlace: (point: GroundPoint) => {
          const current = stateRef.current;
          const kind =
            current.activeTool === "plane" ? "plane" : current.activeShape;
          const terrain = current.terrain;
          // Rest the new object on the island (or water) when terrain is on.
          const baseY =
            terrain.enabled && terrain.data
              ? roundTo(sampleTerrainSupportY(terrain.data, point.x, point.z))
              : 0;
          dispatch({
            type: "add-object",
            object: createPlacementObject(
              kind,
              current.objects,
              point,
              baseY,
              current.activeLayerId,
            ),
          });
        },
        onPaintCell: (col, row, strokeId) =>
          dispatch({ type: "paint-world-cell", col, row, strokeId }),
      });
    } catch (error) {
      container.replaceChildren();
      const message =
        error instanceof Error
          ? error.message
          : "WebGL could not be started in this browser.";
      // Defer to a microtask: effect bodies should not trigger synchronous renders.
      queueMicrotask(() => setInitError(message));
      return;
    }

    // Restore the orbit camera saved when the 3D stage was last hidden. The
    // token memory seeds the focus effect below so a layout applied in 2D
    // still reframes the camera once the 3D stage comes back.
    const memory = memoryRef.current;
    lastFocusTokenRef.current = memory.seenFocusToken;
    // If Explore ended while the 3D stage was hidden in 2D, the saved
    // pre-explore editing pose is the right place to land, not the follow pose.
    const endIn2D = memory.explorePose !== null && !stateRef.current.world.explore;
    const restoringPose = endIn2D ? memory.explorePose : memory.pose;
    if (restoringPose) engine.setCameraPose(restoringPose);
    if (endIn2D) {
      memory.pose = memory.explorePose;
      memory.explorePose = null;
    }
    engineRef.current = engine;

    return () => {
      memory.pose = engine.getCameraPose();
      memory.seenFocusToken = lastFocusTokenRef.current;
      engineRef.current = null;
      engine.dispose();
    };
  }, [dispatch, memoryRef]);

  // Reconcile Three.js meshes with the scene objects and layers owned by React state.
  useEffect(() => {
    engineRef.current?.syncScene(
      state.objects,
      state.layers,
      state.selectedId,
      state.selectedLayerId,
    );
  }, [
    state.objects,
    state.layers,
    state.selectedId,
    state.selectedLayerId,
  ]);

  // Swap the terrain heightfield whenever a worker result or toggle lands.
  useEffect(() => {
    engineRef.current?.syncTerrain(state.terrain.data, state.terrain.enabled);
  }, [state.terrain.data, state.terrain.enabled]);

  // Mirror the tile world (grid size + cells) so the 3D surface rebuilds.
  useEffect(() => {
    engineRef.current?.syncWorld({
      gridSize: state.world.gridSize,
      cells: state.world.cells,
    });
  }, [state.world.gridSize, state.world.cells]);

  // Reconcile the cast: figures are rebuilt on style/colour changes and eased
  // between cells as the explorer moves.
  useEffect(() => {
    engineRef.current?.syncCharacters({
      gridSize: state.world.gridSize,
      characters: displayCharacters,
      activeCharacterId: state.world.activeCharacterId,
    });
  }, [
    state.world.gridSize,
    displayCharacters,
    state.world.activeCharacterId,
  ]);

  // Follow the explorer in Explore mode and restore the editing camera on
  // exit. The pre-explore pose lives in the workspace memory so a 2D detour
  // during a run still returns to the original editing view.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const memory = memoryRef.current;

    if (!explorerId) {
      memory.explorePose = null;
      engine.setExploreCharacter(null);
      return;
    }

    if (!memory.explorePose) {
      memory.explorePose = engine.getCameraPose();
    }
    engine.setExploreCharacter(explorerId, memory.explorePose);
  }, [explorerId, memoryRef]);

  // Reframe after a starter layout, grid resize or project load bumped the
  // focus token. Token 0 is a fresh workspace and keeps the default camera.
  useEffect(() => {
    const token = state.world.focusToken;
    if (token === lastFocusTokenRef.current) return;
    lastFocusTokenRef.current = token;
    if (token === 0) return;

    // Keep the island framed as before when a project only contains terrain.
    const current = stateRef.current;
    const hasTiles = current.world.cells.some((kind) => kind !== "void");
    if (!hasTiles && current.terrain.enabled) return;

    engineRef.current?.frameWorld(state.world.gridSize);
  }, [state.world.focusToken, state.world.gridSize]);

  // Tell the engine which tool receives canvas clicks and drives the gizmo.
  useEffect(() => {
    engineRef.current?.setActiveTool(state.activeTool);
  }, [state.activeTool]);

  // Forward panel toggles to the engine. Runs after mount and on every change.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    engine.setGridVisible(showGrid);
    engine.setAxesVisible(showAxes);
    engine.setWireframe(wireframe);
  }, [showGrid, showAxes, wireframe]);

  return (
    <section
      className={`viewport-stage${
        isPlacing || isPainting ? " viewport-stage--placing" : ""
      }${isExploring ? " viewport-stage--exploring" : ""}`}
      aria-label="3D viewport"
    >
      <div ref={containerRef} className="viewport-canvas-host" />

      <ViewModeSwitch />

      {initError ? (
        <div className="viewport-fallback" role="alert">
          <span className="viewport-fallback__icon" aria-hidden="true">
            <TriangleAlert size={20} />
          </span>
          <p className="viewport-fallback__title">3D viewport unavailable</p>
          <p className="viewport-fallback__text">{initError}</p>
        </div>
      ) : (
        <>
          <div className="viewport-stage__overlay viewport-stage__overlay--tl">
            <Camera size={12} aria-hidden="true" />
            User perspective
          </div>
          <div className="viewport-stage__overlay viewport-stage__overlay--tr">
            <Sun size={12} aria-hidden="true" />
            Studio light
          </div>
          {isExploring ? null : (
            <>
              <div className="viewport-stage__overlay viewport-stage__overlay--tool">
                <ToolIcon size={12} aria-hidden="true" />
                {isPlacing
                  ? placementBlocked
                    ? `${activeTool.label} · layer locked`
                    : `${activeTool.label} · click ground`
                  : isPainting
                    ? `${activeTool.label} · ${brush.label}`
                    : activeTool.label}
              </div>
              {isPainting ? (
                <div className="viewport-stage__brush" aria-hidden="true">
                  <span
                    className="viewport-stage__brush-chip"
                    style={brushChipStyle}
                  />
                  Painting {brush.label} · drag on the grid
                </div>
              ) : null}
            </>
          )}
        </>
      )}

      <ExploreHud />
      <ExploreLaunch />
    </section>
  );
}
