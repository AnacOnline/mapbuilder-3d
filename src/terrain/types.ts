import type { TerrainPresetId } from "./presets";

/** User-facing inputs that fully determine a generated world. */
export interface TerrainSettings {
  preset: TerrainPresetId;
  /** Integer seed; the same preset + seed always rebuilds the same map. */
  seed: number;
  /** World-space Y at normalized height 1 (how tall the relief gets). */
  heightScale: number;
}

export interface TerrainStats {
  /** Share of grid vertices above sea level (0..1). */
  landShare: number;
  /** Tallest normalized height (0..1). */
  peakHeight: number;
  riverCells: number;
}

/**
 * Generated heightfield and biome colours. Typed arrays keep the worker
 * transfer cheap and give Three.js and Canvas 2D direct access to the data.
 */
export interface TerrainData {
  /** Vertices per side. */
  gridSize: number;
  /** Width and depth of the terrain square in world units. */
  size: number;
  heightScale: number;
  /** Normalized waterline (multiply by heightScale for world Y). */
  seaLevel: number;
  waterTint: string;
  /** Row-major normalized heights (0..1), length gridSize². */
  heights: Float32Array;
  /** Row-major sRGB colours (0..255), length gridSize² × 3. */
  colors: Uint8Array;
  /** Row-major river strength (0 = dry, 0..1 otherwise), length gridSize². */
  flow: Float32Array;
  stats: TerrainStats;
}

export interface TerrainWorkerRequest {
  requestId: number;
  settings: TerrainSettings;
}

export type TerrainWorkerResponse =
  | { requestId: number; ok: true; data: TerrainData }
  | { requestId: number; ok: false; message: string };
