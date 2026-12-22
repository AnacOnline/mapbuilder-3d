import {
  ClampToEdgeWrapping,
  DataTexture,
  FrontSide,
  Group,
  LinearFilter,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RGBAFormat,
  type Material,
  type Texture,
} from "three";
import type { SceneObject } from "../../state/builder";
import { getTerrainWaterY, WATER_SURFACE_LIFT } from "../../terrain/sampleTerrain";
import type { TerrainData } from "../../terrain/types";
import { createObjectMesh } from "../objects/createObjectMesh";
import { buildTerrainGeometry } from "../terrain/createTerrainGeometry";

export interface ExportSceneOptions {
  /** All scene objects; hidden ones are skipped automatically. */
  objects: readonly SceneObject[];
  terrain: TerrainData | null;
  includeTerrain: boolean;
}

export interface ExportScene {
  root: Group;
  terrainIncluded: boolean;
  objectCount: number;
  triangleCount: number;
  /** Free every geometry, material and texture owned by this export scene. */
  dispose(): void;
}

/** Peak opacity baked into the exported water sheet's alpha channel. */
const EXPORT_WATER_OPACITY = 0.58;
/** Peak dissolve used in the OBJ/MTL material (MTL has no alpha texture). */
export const EXPORT_WATER_MTL_DISSOLVE = 0.55;
const WATER_ALPHA_TEXTURE_SIZE = 64;

function isTexture(value: unknown): value is Texture {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { isTexture?: boolean }).isTexture === true
  );
}

/**
 * RGBA soft-edge mask for the exported water tile.
 *
 * Unlike the viewport's `alphaMap` (which reads the green channel), export
 * formats understand alpha in the base-colour texture, so RGB is white and
 * the edge fade lives in the alpha channel.
 */
function createExportWaterTexture(): DataTexture {
  const size = WATER_ALPHA_TEXTURE_SIZE;
  const pixels = new Uint8Array(size * size * 4);

  for (let iz = 0; iz < size; iz++) {
    for (let ix = 0; ix < size; ix++) {
      const u = (ix + 0.5) / size;
      const v = (iz + 0.5) / size;
      const distanceToEdge = Math.min(u, 1 - u, v, 1 - v);
      const fade = MathUtils.smoothstep(distanceToEdge, 0.005, 0.075);
      const offset = (iz * size + ix) * 4;
      pixels[offset] = 255;
      pixels[offset + 1] = 255;
      pixels[offset + 2] = 255;
      pixels[offset + 3] = Math.round(fade * EXPORT_WATER_OPACITY * 255);
    }
  }

  const texture = new DataTexture(pixels, size, size, RGBAFormat);
  texture.name = "WaterAlpha";
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Assemble a self-contained Three.js scene for file export.
 *
 * It mirrors the visible viewport content: the vertex-coloured terrain, the
 * translucent water sheet and one mesh per visible scene object. Everything
 * created here is owned by the returned handle, so callers can build, export
 * and dispose without touching the live viewport scene.
 */
export function buildExportScene(options: ExportSceneOptions): ExportScene {
  const { objects, terrain, includeTerrain } = options;
  const root = new Group();
  root.name = "MapBuilder3D";
  let triangleCount = 0;

  const add = (mesh: Mesh): void => {
    root.add(mesh);
    const geometry = mesh.geometry;
    triangleCount += geometry.index
      ? geometry.index.count / 3
      : geometry.getAttribute("position").count / 3;
  };

  const includeTerrainLayer = includeTerrain && terrain !== null;
  if (includeTerrainLayer && terrain) {
    const terrainMaterial = new MeshStandardMaterial({
      name: "Terrain",
      vertexColors: true,
      roughness: 0.94,
      metalness: 0,
      side: FrontSide,
    });
    const terrainMesh = new Mesh(
      buildTerrainGeometry(terrain),
      terrainMaterial,
    );
    terrainMesh.name = "Terrain";
    terrainMesh.userData.exportRole = "terrain";
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    add(terrainMesh);

    const waterMaterial = new MeshStandardMaterial({
      name: "Water",
      color: terrain.waterTint,
      map: createExportWaterTexture(),
      roughness: 0.16,
      metalness: 0.06,
      transparent: true,
      depthWrite: false,
      side: FrontSide,
    });
    const waterMesh = new Mesh(
      new PlaneGeometry(terrain.size, terrain.size),
      waterMaterial,
    );
    waterMesh.name = "Water";
    waterMesh.userData.exportRole = "water";
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = getTerrainWaterY(terrain) + WATER_SURFACE_LIFT;
    add(waterMesh);
  }

  let objectCount = 0;
  for (const object of objects) {
    if (!object.visible) continue;
    const mesh = createObjectMesh(object, false);
    // Textures and wireframe are viewport-only; exported materials are solid.
    mesh.material.name = `${object.name} material`;
    add(mesh);
    objectCount++;
  }

  return {
    root,
    terrainIncluded: includeTerrainLayer,
    objectCount,
    triangleCount,
    dispose() {
      root.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        node.geometry.dispose();
        const materials: Material[] = Array.isArray(node.material)
          ? node.material
          : [node.material];
        for (const material of materials) {
          for (const value of Object.values(material)) {
            if (isTexture(value)) value.dispose();
          }
          material.dispose();
        }
      });
      root.removeFromParent();
      root.clear();
    },
  };
}
