import { MOUSE, Vector3 } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { PerspectiveCamera } from "three";

/** Point the camera orbits around and looks at by default. */
export const DEFAULT_CAMERA_TARGET = new Vector3(0, 0.75, 0);

/**
 * OrbitControls turns pointer gestures into camera movement:
 * left-drag orbits, right-drag pans, wheel zooms. Damping adds a little
 * inertia when the pointer is released.
 */
export function createViewportControls(
  camera: PerspectiveCamera,
  canvas: HTMLCanvasElement,
): OrbitControls {
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(DEFAULT_CAMERA_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.85;
  controls.zoomSpeed = 0.9;
  controls.panSpeed = 0.85;
  // Keep panning parallel to the ground instead of the screen.
  controls.screenSpacePanning = false;
  controls.minDistance = 3;
  controls.maxDistance = 64;
  // Stop just before the camera dips below the ground plane.
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.mouseButtons = {
    LEFT: MOUSE.ROTATE,
    MIDDLE: MOUSE.DOLLY,
    RIGHT: MOUSE.PAN,
  };
  controls.update();
  return controls;
}
