import {
  TERRAIN_HEIGHT_MAX,
  TERRAIN_HEIGHT_MIN,
  TERRAIN_SEED_MAX,
  TERRAIN_SEED_MIN,
} from "./constants";
import { isTerrainPresetId } from "./presets";
import type { TerrainSettings } from "./types";

export const DEFAULT_TERRAIN_SETTINGS: TerrainSettings = {
  preset: "archipelago",
  seed: 731942,
  heightScale: 3.6,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Coerce any (possibly loaded or edited) settings into their valid ranges. */
export function normalizeTerrainSettings(
  settings: TerrainSettings,
): TerrainSettings {
  const preset = isTerrainPresetId(settings.preset)
    ? settings.preset
    : DEFAULT_TERRAIN_SETTINGS.preset;

  const seed = Number.isFinite(settings.seed)
    ? Math.round(clamp(settings.seed, TERRAIN_SEED_MIN, TERRAIN_SEED_MAX))
    : DEFAULT_TERRAIN_SETTINGS.seed;

  const heightScale = Number.isFinite(settings.heightScale)
    ? Math.round(
        clamp(settings.heightScale, TERRAIN_HEIGHT_MIN, TERRAIN_HEIGHT_MAX) *
          10,
      ) / 10
    : DEFAULT_TERRAIN_SETTINGS.heightScale;

  return { preset, seed, heightScale };
}

/** Fresh six-digit seed for the randomize button. */
export function randomTerrainSeed(): number {
  const span = TERRAIN_SEED_MAX - TERRAIN_SEED_MIN + 1;
  return TERRAIN_SEED_MIN + Math.floor(Math.random() * span);
}
