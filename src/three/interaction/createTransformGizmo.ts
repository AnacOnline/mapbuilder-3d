import { MathUtils, type PerspectiveCamera } from "three";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { VIEWPORT_THEME } from "../viewport/theme";

/**
 * TransformControls provides the translate / rotate / scale gizmos shown on
 * the selected mesh. It shares the camera and canvas with OrbitControls.
 */
export function createTransformGizmo(
  camera: PerspectiveCamera,
  canvas: HTMLCanvasElement,
): TransformControls {
  const gizmo = new TransformControls(camera, canvas);

  gizmo.setSpace("world");
  gizmo.setSize(1);
  // Blender-style snapping keeps map geometry on tidy increments.
  gizmo.setTranslationSnap(0.5);
  gizmo.setRotationSnap(MathUtils.degToRad(15));
  gizmo.setScaleSnap(0.1);
  gizmo.setColors(
    VIEWPORT_THEME.axisX,
    VIEWPORT_THEME.axisY,
    VIEWPORT_THEME.axisZ,
    VIEWPORT_THEME.gizmoActive,
  );

  return gizmo;
}
