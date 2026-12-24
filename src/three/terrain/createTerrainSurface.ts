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
  type BufferGeometry,
} from "three";
import {
  getTerrainWaterY,
  sampleTerrainSupportY,
  WATER_SURFACE_LIFT,
} from "../../terrain/sampleTerrain";
import type { TerrainData } from "../../terrain/types";
import { buildTerrainGeometry } from "./createTerrainGeometry";

export interface TerrainSurface {
  root: Group;
  mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  water: Mesh<PlaneGeometry, MeshStandardMaterial>;
  /** Field currently uploaded to the mesh. */
  data: TerrainData;
  /** Swap in a newly generated field, reusing the mesh and materials. */
  update(data: TerrainData): void;
  /** World Y where a new object would rest at x/z (ground, or water surface). */
  getSupportHeight(x: number, z: number): number;
  setWireframe(enabled: boolean): void;
  dispose(): void;
}

function getWaterSheetY(data: TerrainData): number {
  return getTerrainWaterY(data) + WATER_SURFACE_LIFT;
}

/**
 * Soft alpha mask for the water sheet: opaque in the middle, fading out over
 * the outer rim so the square plane never shows a hard glassy edge.
 */
function buildWaterAlphaMap(size = 64): DataTexture {
  const data = new Uint8Array(size * size * 4);

  for (let iz = 0; iz < size; iz++) {
    for (let ix = 0; ix < size; ix++) {
      const u = (ix + 0.5) / size;
      const v = (iz + 0.5) / size;
      const distanceToEdge = Math.min(u, 1 - u, v, 1 - v);
      const alpha = MathUtils.smoothstep(distanceToEdge, 0.005, 0.075);
      const byte = Math.round(alpha * 255);
      const offset = (iz * size + ix) * 4;
      data[offset] = byte;
      data[offset + 1] = byte;
      data[offset + 2] = byte;
      data[offset + 3] = 255;
    }
  }

  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Create the terrain layer: a vertex-coloured heightfield plus a translucent
 * water sheet at sea level. The group owns every GPU resource it allocates.
 */
export function createTerrainSurface(
  initialData: TerrainData,
): TerrainSurface {
  const root = new Group();
  root.name = "terrain";

  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0,
    side: FrontSide,
  });
  const mesh = new Mesh(buildTerrainGeometry(initialData), material);
  mesh.name = "terrain-surface";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);

  const waterGeometry = new PlaneGeometry(initialData.size, initialData.size);
  const waterAlphaMap = buildWaterAlphaMap();
  const waterMaterial = new MeshStandardMaterial({
    color: initialData.waterTint,
    roughness: 0.16,
    metalness: 0.06,
    transparent: true,
    opacity: 0.5,
    alphaMap: waterAlphaMap,
    depthWrite: false,
  });
  const water = new Mesh(waterGeometry, waterMaterial);
  water.name = "terrain-water";
  water.rotation.x = -Math.PI / 2;
  water.position.y = getWaterSheetY(initialData);
  water.renderOrder = 2;
  root.add(water);

  const surface: TerrainSurface = {
    root,
    mesh,
    water,
    data: initialData,
    update(next) {
      if (next === surface.data) return;
      mesh.geometry.dispose();
      mesh.geometry = buildTerrainGeometry(next);
      water.position.y = getWaterSheetY(next);
      waterMaterial.color.set(next.waterTint);
      surface.data = next;
    },
    getSupportHeight(x, z) {
      return sampleTerrainSupportY(surface.data, x, z);
    },
    setWireframe(enabled) {
      material.wireframe = enabled;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      waterGeometry.dispose();
      waterMaterial.dispose();
      waterAlphaMap.dispose();
      root.clear();
    },
  };

  return surface;
}
