/** Geometry and input limits shared by the worker and the UI. */

/** The generated terrain always fills a square of this many world units. */
export const TERRAIN_SIZE = 14;

/** Grid cells per side. Vertices per side are TERRAIN_RESOLUTION + 1. */
export const TERRAIN_RESOLUTION = 96;
export const TERRAIN_GRID_SIZE = TERRAIN_RESOLUTION + 1;

export const TERRAIN_SEED_MIN = 100000;
export const TERRAIN_SEED_MAX = 999999;

export const TERRAIN_HEIGHT_MIN = 1;
export const TERRAIN_HEIGHT_MAX = 12;
