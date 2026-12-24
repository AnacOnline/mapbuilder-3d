/**
 * Terrain presets bundle the noise shape, landmass mask, climate thresholds and
 * colour palette that give each world its character. Everything here is plain
 * data, so the worker, the UI and the 2D map renderer stay in sync.
 */

export const TERRAIN_PRESET_IDS = [
  "archipelago",
  "highlands",
  "dunes",
  "fjords",
] as const;

export type TerrainPresetId = (typeof TERRAIN_PRESET_IDS)[number];

/** Hex colours (sRGB) used by the generator and export renderers. */
export interface TerrainPalette {
  deepWater: string;
  shallowWater: string;
  /** Translucent water plane over the 3D terrain. */
  waterTint: string;
  sand: string;
  lowland: string;
  forest: string;
  rock: string;
  snow: string;
  river: string;
}

export interface TerrainPreset {
  id: TerrainPresetId;
  label: string;
  description: string;
  /** Noise features across the map; higher values give smaller landforms. */
  frequency: number;
  octaves: number;
  /** Amplitude falloff per octave. */
  gain: number;
  /** 0 = rolling hills, 1 = sharp ridges. */
  ridge: number;
  /** Domain-warp strength; bends coastlines away from round blobs. */
  warp: number;
  /** Island mask radius (0..1) and how gradually the coast fades. */
  radius: number;
  coastSoftness: number;
  /** Remap elevation: `(raw - bias) * contrast`, clamped to 0..1. */
  bias: number;
  contrast: number;
  /** Normalized waterline inside the 0..1 height range. */
  seaLevel: number;
  moistureBias: number;
  /** Height above which snow settles; values above 1 disable snow. */
  snowLine: number;
  /** Height where bare rock takes over from vegetation. */
  rockLine: number;
  /** Rain accumulation needed before a cell becomes a river. */
  riverThreshold: number;
  palette: TerrainPalette;
}

export const TERRAIN_PRESETS: Record<TerrainPresetId, TerrainPreset> = {
  archipelago: {
    id: "archipelago",
    label: "Archipelago",
    description: "Lush islands ringed by turquoise shallows and quiet lagoons.",
    frequency: 0.9,
    octaves: 4,
    gain: 0.45,
    ridge: 0.12,
    warp: 0.45,
    radius: 0.9,
    coastSoftness: 0.55,
    bias: 0.15,
    contrast: 1.48,
    seaLevel: 0.3,
    moistureBias: 0.12,
    snowLine: 1.2,
    rockLine: 0.86,
    riverThreshold: 30,
    palette: {
      deepWater: "#0c3240",
      shallowWater: "#3aa0a4",
      waterTint: "#3fb3bd",
      sand: "#e9d6a4",
      lowland: "#86c16a",
      forest: "#2f7d4f",
      rock: "#8b8f7e",
      snow: "#f4f1e6",
      river: "#57c9cc",
    },
  },
  highlands: {
    id: "highlands",
    label: "Highlands",
    description: "Rolling uplands climbing into rocky shoulders and snowy peaks.",
    frequency: 0.8,
    octaves: 4,
    gain: 0.48,
    ridge: 0.45,
    warp: 0.32,
    radius: 0.92,
    coastSoftness: 0.45,
    bias: 0.12,
    contrast: 1.5,
    seaLevel: 0.24,
    moistureBias: 0,
    snowLine: 0.72,
    rockLine: 0.55,
    riverThreshold: 45,
    palette: {
      deepWater: "#0f2d44",
      shallowWater: "#3d809d",
      waterTint: "#3f97ae",
      sand: "#d9c9a3",
      lowland: "#74a86c",
      forest: "#306a49",
      rock: "#8a8478",
      snow: "#f3f0e8",
      river: "#6cc0dd",
    },
  },
  dunes: {
    id: "dunes",
    label: "Dunes",
    description: "Sun-baked desert plateaus, clay canyons and rare oases.",
    frequency: 0.85,
    octaves: 4,
    gain: 0.46,
    ridge: 0.22,
    warp: 0.55,
    radius: 0.94,
    coastSoftness: 0.38,
    bias: 0.18,
    contrast: 1.55,
    seaLevel: 0.22,
    moistureBias: -0.38,
    snowLine: 1.2,
    rockLine: 0.72,
    riverThreshold: 70,
    palette: {
      deepWater: "#19454f",
      shallowWater: "#54a3a6",
      waterTint: "#4db0b0",
      sand: "#eed7a1",
      lowland: "#e0b271",
      forest: "#b98a58",
      rock: "#a66a4d",
      snow: "#f4ead8",
      river: "#7fd0d2",
    },
  },
  fjords: {
    id: "fjords",
    label: "Fjords",
    description: "Cold, steep coastlines carved by deep channels and snowfields.",
    frequency: 0.95,
    octaves: 4,
    gain: 0.5,
    ridge: 0.5,
    warp: 0.45,
    radius: 0.97,
    coastSoftness: 0.3,
    bias: 0.1,
    contrast: 1.6,
    seaLevel: 0.32,
    moistureBias: 0.18,
    snowLine: 0.62,
    rockLine: 0.5,
    riverThreshold: 30,
    palette: {
      deepWater: "#0a2132",
      shallowWater: "#3f84a0",
      waterTint: "#4b9cb8",
      sand: "#bdb8a8",
      lowland: "#648f78",
      forest: "#2b5a4c",
      rock: "#6f7a85",
      snow: "#eef3f6",
      river: "#8fd3e8",
    },
  },
};

/** Presets in the order shown by pickers. */
export const TERRAIN_PRESET_LIST: readonly TerrainPreset[] =
  TERRAIN_PRESET_IDS.map((id) => TERRAIN_PRESETS[id]);

export function isTerrainPresetId(value: unknown): value is TerrainPresetId {
  return typeof value === "string" && value in TERRAIN_PRESETS;
}

export function getTerrainPreset(id: TerrainPresetId): TerrainPreset {
  return isTerrainPresetId(id) ? TERRAIN_PRESETS[id] : TERRAIN_PRESETS.archipelago;
}
