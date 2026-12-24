import type { Object3D } from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

/**
 * Encode an export scene as a single binary glTF 2.0 (`.glb`) file.
 *
 * GLTFExporter does the heavy lifting: it walks the scene graph, packs vertex
 * attributes, vertex colours and the water alpha texture into one buffer and
 * returns an ArrayBuffer. Loading it lazily from the Export dialog keeps the
 * exporter out of the initial builder bundle.
 */
export async function exportGlb(root: Object3D): Promise<Blob> {
  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(root, {
    binary: true,
    onlyVisible: true,
    // Keep clean position/rotation/scale nodes instead of baked matrices.
    trs: true,
  });

  if (!(result instanceof ArrayBuffer)) {
    throw new Error("GLB export did not return binary data.");
  }

  return new Blob([result], { type: "model/gltf-binary" });
}
