import {
  Mesh,
  type BufferGeometry,
  type MeshStandardMaterial,
} from "three";
import type { SceneObject, SceneObjectKind, SceneSize } from "../../state/builder";
import { applyObjectTransform } from "./applyObjectTransform";
import { createObjectGeometry } from "./createObjectGeometry";
import { createObjectMaterial } from "./createObjectMaterial";

export type SceneObjectMesh = Mesh<BufferGeometry, MeshStandardMaterial>;

/** Cache key used to rebuild geometry only when kind or dimensions change. */
export function getGeometryKey(kind: SceneObjectKind, size: SceneSize): string {
  return `${kind}:${size.width}|${size.height}|${size.depth}`;
}

export function createObjectMesh(
  object: SceneObject,
  wireframe: boolean,
): SceneObjectMesh {
  const material = createObjectMaterial(object.kind, object.color, wireframe);
  const mesh: SceneObjectMesh = new Mesh(
    createObjectGeometry(object.kind, object.size),
    material,
  );

  mesh.name = object.name;
  mesh.castShadow = object.kind !== "plane";
  mesh.receiveShadow = true;
  mesh.userData.objectId = object.id;
  mesh.userData.geometryKey = getGeometryKey(object.kind, object.size);
  mesh.userData.color = object.color;
  mesh.visible = object.visible;

  applyObjectTransform(mesh, object);
  return mesh;
}
