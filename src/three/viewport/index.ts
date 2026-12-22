/**
 * Public entry point for the viewport's Three.js layer.
 * Feature components import from here only, never from individual modules.
 */
export {
  createViewportEngine,
  ViewportEngine,
  type ObjectTransformSnapshot,
  type ViewportCallbacks,
} from "./ViewportEngine";
export type { GroundPoint } from "../interaction/pickInScene";
