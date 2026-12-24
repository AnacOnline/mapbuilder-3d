import { BufferAttribute, BufferGeometry } from "three";
import type { TerrainData } from "../../terrain/types";

/** sRGB byte to linear working space, as Three.js expects in vertex colours. */
export function srgbToLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045
    ? value / 12.92
    : Math.pow((value + 0.055) / 1.055, 2.4);
}

/**
 * Turn a terrain field into a smooth-shaded heightfield mesh.
 *
 * Concept: a PlaneGeometry is not flexible enough here, so we assemble a
 * BufferGeometry by hand: one vertex per grid sample, a colour per vertex and
 * two triangles per grid cell. `computeVertexNormals` then averages face
 * normals so light glides over hills instead of showing every quad.
 *
 * Shared by the live viewport surface and the 3D exporters so both always
 * describe the same island.
 */
export function buildTerrainGeometry(data: TerrainData): BufferGeometry {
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
