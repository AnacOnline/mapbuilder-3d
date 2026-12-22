import { useEffect, useRef, useState } from "react";
import { Camera, Sun, TriangleAlert } from "lucide-react";
import { useBuilder } from "../../../state/builder";
import {
  createViewportEngine,
  type ViewportEngine,
} from "../../../three/viewport";
import { getToolById } from "../tools";

/**
 * React host for the Three.js canvas.
 *
 * Responsibilities are split deliberately:
 * - React owns builder state and the HTML overlay chips.
 * - src/three/viewport owns the scene, renderer, camera and controls.
 * - The two effects below mount the engine once and forward display settings.
 */
export function ViewportStage() {
  const { state } = useBuilder();
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ViewportEngine | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  const activeTool = getToolById(state.activeTool);
  const ToolIcon = activeTool.icon;
  const { showGrid, showAxes, wireframe } = state.viewport;

  // Create the engine when the component mounts; dispose it on unmount.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let engine: ViewportEngine;
    try {
      engine = createViewportEngine(container);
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
  }, []);

  // Forward panel toggles to the engine. Runs after mount and on every change.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    engine.setGridVisible(showGrid);
    engine.setAxesVisible(showAxes);
    engine.setWireframe(wireframe);
  }, [showGrid, showAxes, wireframe]);

  return (
    <section className="viewport-stage" aria-label="3D viewport">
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
            {activeTool.label}
          </div>
        </>
      )}
    </section>
  );
}
