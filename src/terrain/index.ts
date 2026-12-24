/**
 * Public terrain API for React components. The generator itself is deliberately
 * not re-exported here: only the worker imports it, so `simplex-noise` stays
 * out of the main bundle.
 */
export {
  TERRAIN_GRID_SIZE,
  TERRAIN_HEIGHT_MAX,
  TERRAIN_HEIGHT_MIN,
  TERRAIN_RESOLUTION,
  TERRAIN_SEED_MAX,
  TERRAIN_SEED_MIN,
  TERRAIN_SIZE,
} from "./constants";
export {
  getTerrainPreset,
  isTerrainPresetId,
  TERRAIN_PRESET_IDS,
  TERRAIN_PRESET_LIST,
  TERRAIN_PRESETS,
} from "./presets";
export type { TerrainPalette, TerrainPreset, TerrainPresetId } from "./presets";
export {
  getTerrainWaterY,
  isInsideTerrain,
  sampleTerrainHeight,
  sampleTerrainSupportY,
  WATER_SURFACE_LIFT,
} from "./sampleTerrain";
export {
  DEFAULT_TERRAIN_SETTINGS,
  normalizeTerrainSettings,
  randomTerrainSeed,
} from "./settings";
export type {
  TerrainData,
  TerrainSettings,
  TerrainStats,
  TerrainWorkerRequest,
  TerrainWorkerResponse,
} from "./types";
