import type { TerrainData } from "./types";

/** Lift applied to the water sheet so it never z-fights the sea floor. */
export const WATER_SURFACE_LIFT = 0.006;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** World Y of the flat water sheet (sea level scaled to world units). */
export function getTerrainWaterY(data: TerrainData): number {
  return data.seaLevel * data.heightScale;
}

/** True when world x/z falls inside the square terrain footprint. */
export function isInsideTerrain(
  data: TerrainData,
  x: number,
  z: number,
): boolean {
  const half = data.size / 2;
  return Math.abs(x) <= half && Math.abs(z) <= half;
}

/**
 * Bilinear terrain height in world units at a world x/z. Samples outside the
 * footprint clamp to the edge (which the generator always sinks to sea floor).
 */
export function sampleTerrainHeight(
  data: TerrainData,
  x: number,
  z: number,
): number {
  const { gridSize, size, heights, heightScale } = data;
  const last = gridSize - 1;
  const fx = clamp01((x + size / 2) / size) * last;
  const fz = clamp01((z + size / 2) / size) * last;
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const x1 = Math.min(last, x0 + 1);
  const z1 = Math.min(last, z0 + 1);
  const tx = fx - x0;
  const tz = fz - z0;

  const top = lerp(
    heights[z0 * gridSize + x0],
    heights[z0 * gridSize + x1],
    tx,
  );
  const bottom = lerp(
    heights[z1 * gridSize + x0],
    heights[z1 * gridSize + x1],
    tx,
  );

  return lerp(top, bottom, tz) * heightScale;
}

/**
 * World Y where a new object should rest at x/z: the terrain surface on land,
 * the water sheet over sea, and the plain stage ground outside the footprint.
 */
export function sampleTerrainSupportY(
  data: TerrainData,
  x: number,
  z: number,
): number {
  if (!isInsideTerrain(data, x, z)) return 0;
  return Math.max(
    sampleTerrainHeight(data, x, z),
    getTerrainWaterY(data) + WATER_SURFACE_LIFT,
  );
}
