import {
  BufferAttribute,
  BufferGeometry,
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
} from "three";
import {
  getTerrainWaterY,
  sampleTerrainSupportY,
  WATER_SURFACE_LIFT,
} from "../../terrain/sampleTerrain";
import type { TerrainData } from "../../terrain/types";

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

/** sRGB byte to linear working space, as Three.js expects in vertex colours. */
function srgbToLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045
    ? value / 12.92
    : Math.pow((value + 0.055) / 1.055, 2.4);
}

function getWaterSheetY(data: TerrainData): number {
  return getTerrainWaterY(data) + WATER_SURFACE_LIFT;
}

/**
 * Turn a terrain field into a smooth-shaded heightfield mesh.
 *
 * Concept: a PlaneGeometry is not flexible enough here, so we assemble a
 * BufferGeometry by hand: one vertex per grid sample, a colour per vertex and
 * two triangles per grid cell. `computeVertexNormals` then averages face
 * normals so light glides over hills instead of showing every quad.
 */
function buildTerrainGeometry(data: TerrainData): BufferGeometry {
  const { gridSize, size, heights, colors, heightScale } = data;
  const vertexCount = gridSize * gridSize;
  const step = size / (gridSize - 1);
  const half = size / 2;

  const positions = new Float32Array(vertexCount * 3);
  const vertexColors = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);

  for (let iz = 0; iz < gridSize; iz++) {
    for (let ix = 0; ix < gridSize; ix++) {
      const index = iz * gridSize + ix;
      positions[index * 3] = ix * step - half;
      positions[index * 3 + 1] = heights[index] * heightScale;
      positions[index * 3 + 2] = iz * step - half;

      vertexColors[index * 3] = srgbToLinear(colors[index * 3]);
      vertexColors[index * 3 + 1] = srgbToLinear(colors[index * 3 + 1]);
      vertexColors[index * 3 + 2] = srgbToLinear(colors[index * 3 + 2]);

      uvs[index * 2] = ix / (gridSize - 1);
      uvs[index * 2 + 1] = 1 - iz / (gridSize - 1);
    }
  }

  const cells = gridSize - 1;
  const indices = new Uint32Array(cells * cells * 6);
  let cursor = 0;

  for (let iz = 0; iz < cells; iz++) {
    for (let ix = 0; ix < cells; ix++) {
      const topLeft = iz * gridSize + ix;
      const topRight = topLeft + 1;
      const bottomLeft = topLeft + gridSize;
      const bottomRight = bottomLeft + 1;

      // Counter-clockwise seen from above (+Y) so front faces look upward.
      indices[cursor++] = topLeft;
      indices[cursor++] = bottomLeft;
      indices[cursor++] = topRight;
      indices[cursor++] = topRight;
      indices[cursor++] = bottomLeft;
      indices[cursor++] = bottomRight;
    }
  }

  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("color", new BufferAttribute(vertexColors, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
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
