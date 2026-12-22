import type { SceneObject } from "../../state/builder";
import { OBJECT_COLOR_HEX } from "../../utils/sceneCatalog";
import { applyObjectTransform } from "./applyObjectTransform";
import { createObjectGeometry } from "./createObjectGeometry";
import { getGeometryKey, type SceneObjectMesh } from "./createObjectMesh";

/**
 * Bring an existing mesh in line with its React state description.
 * `skipTransform` is used while TransformControls is dragging so a state
 * refresh cannot fight the live gizmo movement.
 */
export function updateObjectMesh(
  mesh: SceneObjectMesh,
  object: SceneObject,
  wireframe: boolean,
  skipTransform = false,
): void {
  const nextGeometryKey = getGeometryKey(object.kind, object.size);

  if (mesh.userData.geometryKey !== nextGeometryKey) {
    const previousGeometry = mesh.geometry;
    mesh.geometry = createObjectGeometry(object.kind, object.size);
    previousGeometry.dispose();
    mesh.userData.geometryKey = nextGeometryKey;
  }

  if (mesh.userData.color !== object.color) {
    mesh.material.color.set(OBJECT_COLOR_HEX[object.color]);
    mesh.userData.color = object.color;
  }

  mesh.material.wireframe = wireframe;
  mesh.visible = object.visible;
  mesh.name = object.name;

  if (!skipTransform) {
    applyObjectTransform(mesh, object);
  }
}
