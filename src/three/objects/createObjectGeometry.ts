import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  PlaneGeometry,
  SphereGeometry,
  type BufferGeometry,
} from "three";
import type { SceneObjectKind, SceneSize } from "../../state/builder";

/**
 * Build the base geometry for a scene object kind from unit primitives, then
 * scale it to the requested size. The mesh keeps its own transform free for
 * user rotation/scale.
 */
export function createObjectGeometry(
  kind: SceneObjectKind,
  size: SceneSize,
): BufferGeometry {
  switch (kind) {
    case "cylinder": {
      const geometry = new CylinderGeometry(0.5, 0.5, 1, 40, 1);
      geometry.scale(size.width, size.height, size.depth);
      return geometry;
    }

    case "cone": {
      const geometry = new ConeGeometry(0.5, 1, 40, 1);
      geometry.scale(size.width, size.height, size.depth);
      return geometry;
    }

    case "sphere": {
      const geometry = new SphereGeometry(0.5, 36, 24);
      geometry.scale(size.width, size.height, size.depth);
      return geometry;
    }

    case "plane": {
      const geometry = new PlaneGeometry(1, 1, 1, 1);
      // PlaneGeometry starts upright (XY); lay it flat on the XZ ground plane.
      geometry.rotateX(-Math.PI / 2);
      geometry.scale(size.width, 1, size.depth);
      return geometry;
    }

    case "box":
    case "extrusion":
    default: {
      const geometry = new BoxGeometry(1, 1, 1);
      geometry.scale(size.width, size.height, size.depth);
      return geometry;
    }
  }
}
