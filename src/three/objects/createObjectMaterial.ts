import { DoubleSide, FrontSide, MeshStandardMaterial } from "three";
import type { ObjectColor, SceneObjectKind } from "../../state/builder";
import { OBJECT_COLOR_HEX } from "../../utils/sceneCatalog";

/**
 * One material per object. Unique materials let colour, wireframe and side
 * settings change without affecting other objects in the scene.
 */
export function createObjectMaterial(
  kind: SceneObjectKind,
  color: ObjectColor,
  wireframe: boolean,
): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: OBJECT_COLOR_HEX[color],
    roughness: 0.55,
    metalness: 0.04,
    // Planes are paper-thin: render both faces so rotating them keeps them visible.
    side: kind === "plane" ? DoubleSide : FrontSide,
    wireframe,
  });
}
