import { useEffect, useRef, useState } from "react";
import { Camera, Sun, TriangleAlert } from "lucide-react";
import { createPlacementObject, useBuilder } from "../../../state/builder";
import { sampleTerrainSupportY } from "../../../terrain";
import {
  createViewportEngine,
  type GroundPoint,
  type ViewportEngine,
} from "../../../three/viewport";
import { getToolById } from "../tools";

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
export function ViewportStage() {
  const { state, dispatch } = useBuilder();
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ViewportEngine | null>(null);
  // Latest state for engine callbacks, which are bound once at mount.
  const stateRef = useRef(state);
  const [initError, setInitError] = useState<string | null>(null);

  const activeTool = getToolById(state.activeTool);
  const ToolIcon = activeTool.icon;
  const isPlacing =
    state.activeTool === "plane" || state.activeTool === "shape";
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
            ),
          });
        },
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

    engineRef.current = engine;

    return () => {
      engineRef.current = null;
      engine.dispose();
    };
  }, [dispatch]);

  // Reconcile Three.js meshes with the scene objects owned by React state.
  useEffect(() => {
    engineRef.current?.syncScene(state.objects, state.selectedId);
  }, [state.objects, state.selectedId]);

  // Swap the terrain heightfield whenever a worker result or toggle lands.
  useEffect(() => {
    engineRef.current?.syncTerrain(state.terrain.data, state.terrain.enabled);
  }, [state.terrain.data, state.terrain.enabled]);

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
      className={`viewport-stage${isPlacing ? " viewport-stage--placing" : ""}`}
      aria-label="3D viewport"
    >
      <div ref={containerRef} className="viewport-canvas-host" />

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
          <div className="viewport-stage__overlay viewport-stage__overlay--tool">
            <ToolIcon size={12} aria-hidden="true" />
            {isPlacing ? `${activeTool.label} · click ground` : activeTool.label}
          </div>
        </>
      )}
    </section>
  );
}
