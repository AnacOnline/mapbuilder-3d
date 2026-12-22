import {
  Plane,
  Raycaster,
  Vector2,
  Vector3,
  type Camera,
  type Object3D,
} from "three";

export interface GroundPoint {
  x: number;
  z: number;
}

/** Placement is limited to the visible 40 × 40 grid. */
const PLACEMENT_HALF_EXTENT = 19.5;

const raycaster = new Raycaster();
const pointerNdc = new Vector2();
const groundPlane = new Plane(new Vector3(0, 1, 0), 0);
const groundHit = new Vector3();

function setRayFromPointer(
  camera: Camera,
  canvas: HTMLCanvasElement,
  event: PointerEvent,
): boolean {
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;

  // Convert CSS pixels to normalized device coordinates (-1 … 1).
  pointerNdc.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointerNdc, camera);
  return true;
}

/** Return the id of the first visible mesh under the pointer, if any. */
export function pickObjectId(
  camera: Camera,
  canvas: HTMLCanvasElement,
  candidates: Object3D[],
  event: PointerEvent,
): string | null {
  if (candidates.length === 0) return null;
  if (!setRayFromPointer(camera, canvas, event)) return null;

  const hit = raycaster.intersectObjects(candidates, false)[0];
  const objectId = hit?.object.userData.objectId;
  return typeof objectId === "string" ? objectId : null;
}

/**
 * Intersect the pointer ray with the ground plane and snap the hit to the
 * nearest grid intersection. Returns null for sky clicks or far-off points.
 */
export function pickGroundPoint(
  camera: Camera,
  canvas: HTMLCanvasElement,
  event: PointerEvent,
): GroundPoint | null {
  if (!setRayFromPointer(camera, canvas, event)) return null;

  const hit = raycaster.ray.intersectPlane(groundPlane, groundHit);
  if (!hit) return null;
  if (
    Math.abs(hit.x) > PLACEMENT_HALF_EXTENT ||
    Math.abs(hit.z) > PLACEMENT_HALF_EXTENT
  ) {
    return null;
  }

  return { x: Math.round(hit.x), z: Math.round(hit.z) };
}
