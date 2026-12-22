import type { Material, Object3D } from "three";

/**
 * Release GPU buffers and shader programs owned by an object hierarchy.
 * Three.js does not garbage-collect GPU resources automatically, so calling
 * this on teardown avoids memory leaks when the viewport remounts.
 */
export function disposeObject3D(root: Object3D): void {
  root.traverse((node) => {
    const resource = node as Object3D & {
      geometry?: { dispose: () => void };
      material?: Material | Material[];
    };

    resource.geometry?.dispose();

    if (Array.isArray(resource.material)) {
      for (const material of resource.material) material.dispose();
    } else {
      resource.material?.dispose();
    }
  });
}
