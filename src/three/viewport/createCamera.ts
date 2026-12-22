import { PerspectiveCamera } from "three";

/**
 * Camera = the point of view used to project the 3D scene onto the canvas.
 * A perspective camera mimics how our eyes see: distant objects get smaller.
 */
export function createViewportCamera(aspect: number): PerspectiveCamera {
  // field of view (degrees), aspect ratio (width / height), near clip, far clip
  const camera = new PerspectiveCamera(44, aspect, 0.1, 400);
  // Framed so the whole generated island and its shoreline fit comfortably.
  camera.position.set(13.5, 10.5, 16.5);
  camera.lookAt(0, 0.75, 0);
  return camera;
}
