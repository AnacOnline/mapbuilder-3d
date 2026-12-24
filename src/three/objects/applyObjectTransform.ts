import { MathUtils, type Object3D } from "three";
import type { SceneObject } from "../../state/builder";

/**
 * Push React-owned transform values (degrees, plain objects) onto a Three.js
 * object (radians, Vector3 instances).
 */
export function applyObjectTransform(
  object: Object3D,
  transform: Pick<SceneObject, "position" | "rotation" | "scale">,
): void {
  object.position.set(
    transform.position.x,
    transform.position.y,
    transform.position.z,
  );
  object.rotation.set(
    MathUtils.degToRad(transform.rotation.x),
    MathUtils.degToRad(transform.rotation.y),
    MathUtils.degToRad(transform.rotation.z),
  );
  object.scale.set(transform.scale.x, transform.scale.y, transform.scale.z);
}
