import { createNoise2D, type NoiseFunction2D } from "simplex-noise";
import { TERRAIN_GRID_SIZE, TERRAIN_SIZE } from "./constants";
import {
  getTerrainPreset,
  type TerrainPalette,
  type TerrainPreset,
} from "./presets";
import { normalizeTerrainSettings } from "./settings";
import type { TerrainData, TerrainSettings, TerrainStats } from "./types";

type RGB = [number, number, number];
type PaletteRgb = Record<keyof TerrainPalette, RGB>;

/** World-space rise/run at which a slope reads as fully rocky cliff. */
const CLIFF_SLOPE = 2.2;
const MOISTURE_FREQUENCY = 0.55;
const RIVER_OCEAN_EPSILON = 0.004;
/** Accumulation ratio over the threshold that maps to a full-width river. */
const RIVER_WIDTH_SPAN = 16;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Remap raw elevation into 0..1. Peaks ease into a soft ceiling instead of
 * clipping at 1, so summits stay rounded rather than flat-topped.
 */
function softCeiling(raw: number): number {
  if (raw <= 0) return 0;
  if (raw <= 0.82) return raw;
  return 0.82 + 0.18 * Math.tanh((raw - 0.82) / 0.18);
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function hexToRgb(hex: string): RGB {
  const value = hex.replace("#", "");
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

function parsePalette(palette: TerrainPalette): PaletteRgb {
  return {
    deepWater: hexToRgb(palette.deepWater),
    shallowWater: hexToRgb(palette.shallowWater),
    waterTint: hexToRgb(palette.waterTint),
    sand: hexToRgb(palette.sand),
    lowland: hexToRgb(palette.lowland),
    forest: hexToRgb(palette.forest),
    rock: hexToRgb(palette.rock),
    snow: hexToRgb(palette.snow),
    river: hexToRgb(palette.river),
  };
}

/**
 * Small deterministic PRNG (mulberry32). `simplex-noise` only asks for a
 * random function, so this is all it takes to make noise reproducible.
 */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mixSeed(seed: number, salt: number): number {
  let hash = (seed ^ Math.imul(salt, 0x9e3779b1)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35) >>> 0;
  return (hash ^ (hash >>> 16)) >>> 0;
}

/** Each layer gets its own noise field derived from the world seed. */
function seededNoise(seed: number, salt: number): NoiseFunction2D {
  return createNoise2D(mulberry32(mixSeed(seed, salt)));
}

/** Fractal Brownian motion in roughly -1..1. */
function fbm(
  noise: NoiseFunction2D,
  x: number,
  y: number,
  octaves: number,
  gain: number,
): number {
  let amplitude = 1;
  let frequency = 1;
  let sum = 0;
  let total = 0;

  for (let octave = 0; octave < octaves; octave++) {
    sum += noise(x * frequency, y * frequency) * amplitude;
    total += amplitude;
    amplitude *= gain;
    frequency *= 2;
  }

  return sum / total;
}

/** Ridged fractal noise in 0..1: sharp crests where the noise crosses zero. */
function ridged(
  noise: NoiseFunction2D,
  x: number,
  y: number,
  octaves: number,
  gain: number,
): number {
  let amplitude = 1;
  let frequency = 1;
  let sum = 0;
  let total = 0;

  for (let octave = 0; octave < octaves; octave++) {
    const crest = 1 - Math.abs(noise(x * frequency, y * frequency));
    sum += crest * crest * amplitude;
    total += amplitude;
    amplitude *= gain;
    frequency *= 2;
  }

  return sum / total;
}

/**
 * Light box blur over the heightfield. Removes grid-scale grit from the
 * highest noise octaves so hills read as rolling landforms instead of blades.
 * Borders stay fixed because the outer ring is always sea floor.
 */
function smoothHeights(heights: Float32Array, grid: number): void {
  const last = grid - 1;
  const scratch = new Float32Array(heights.length);
  const passes = 2;

  for (let pass = 0; pass < passes; pass++) {
    scratch.set(heights);
    for (let iz = 1; iz < last; iz++) {
      for (let ix = 1; ix < last; ix++) {
        const i = iz * grid + ix;
        const average =
          (scratch[i - 1] +
            scratch[i + 1] +
            scratch[i - grid] +
            scratch[i + grid]) *
          0.25;
        heights[i] = scratch[i] * 0.42 + average * 0.58;
      }
    }
  }
}

/** Tiny binary min-heap used by the depression-filling pass. */
class MinHeap {
  private readonly keys: number[] = [];
  private readonly values: number[] = [];

  get size(): number {
    return this.keys.length;
  }

  push(key: number, value: number): void {
    const { keys, values } = this;
    let index = keys.length;
    keys.push(key);
    values.push(value);

    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (keys[parent] <= key) break;
      keys[index] = keys[parent];
      values[index] = values[parent];
      index = parent;
    }

    keys[index] = key;
    values[index] = value;
  }

  pop(): number {
    const { keys, values } = this;
    const top = values[0];
    const lastKey = keys.pop() ?? 0;
    const lastValue = values.pop() ?? 0;
    const length = keys.length;

    if (length > 0) {
      let index = 0;
      for (;;) {
        const left = index * 2 + 1;
        if (left >= length) break;
        const right = left + 1;
        const child =
          right < length && keys[right] < keys[left] ? right : left;
        if (keys[child] >= lastKey) break;
        keys[index] = keys[child];
        values[index] = values[child];
        index = child;
      }
      keys[index] = lastKey;
      values[index] = lastValue;
    }

    return top;
  }
}

/**
 * Find the lowest neighbour of a cell on the filled heightfield. Borders are
 * skipped so flow stays inside the grid.
 */
function lowestNeighbour(
  filled: Float32Array,
  grid: number,
  ix: number,
  iz: number,
): number {
  const current = iz * grid + ix;
  let lowest = filled[current] - 1e-7;
  let receiver = -1;

  for (let dz = -1; dz <= 1; dz++) {
    const nz = iz + dz;
    if (nz < 0 || nz >= grid) continue;
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dz === 0) continue;
      const nx = ix + dx;
      if (nx < 0 || nx >= grid) continue;
      const neighbour = nz * grid + nx;
      if (filled[neighbour] < lowest) {
        lowest = filled[neighbour];
        receiver = neighbour;
      }
    }
  }

  return receiver;
}

/**
 * Route rain from every cell to its lowest neighbour.
 *
 * Local dips would trap water, so a priority-flood pass first fills closed
 * basins with a tiny downward slope toward the ocean. Accumulating rain in
 * high-to-low order then produces branching rivers wherever enough water
 * gathers, and the flow field marks the cells that become visible rivers.
 */
function computeRiverFlow(
  heights: Float32Array,
  grid: number,
  seaLevel: number,
  threshold: number,
): Float32Array {
  const count = grid * grid;
  const filled = Float32Array.from(heights);
  const visited = new Uint8Array(count);
  const frontier = new MinHeap();

  // Outlets: every cell below sea level (and the map border as a safety net).
  for (let i = 0; i < count; i++) {
    if (heights[i] <= seaLevel) {
      visited[i] = 1;
      frontier.push(heights[i], i);
    }
  }
  for (let k = 0; k < grid; k++) {
    const border = [k, (grid - 1) * grid + k, k * grid, k * grid + grid - 1];
    for (const index of border) {
      if (visited[index]) continue;
      visited[index] = 1;
      frontier.push(heights[index], index);
    }
  }

  // Priority flood: always expand the lowest open cell, lifting closed basins
  // just enough that water can keep stepping downhill toward an outlet.
  const slope = 1e-5;
  while (frontier.size > 0) {
    const current = frontier.pop();
    const ix = current % grid;
    const iz = (current - ix) / grid;
    const spill = filled[current] + slope;

    for (let dz = -1; dz <= 1; dz++) {
      const nz = iz + dz;
      if (nz < 0 || nz >= grid) continue;
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dz === 0) continue;
        const nx = ix + dx;
        if (nx < 0 || nx >= grid) continue;
        const neighbour = nz * grid + nx;
        if (visited[neighbour]) continue;

        visited[neighbour] = 1;
        if (filled[neighbour] < spill) filled[neighbour] = spill;
        frontier.push(filled[neighbour], neighbour);
      }
    }
  }

  // Accumulate rain from the highest filled cells down toward the outlets.
  const order = new Int32Array(count);
  for (let i = 0; i < count; i++) order[i] = i;
  order.sort((a, b) => filled[b] - filled[a]);

  const accumulation = new Float32Array(count).fill(1);
  const receivers = new Int32Array(count).fill(-1);

  for (let k = 0; k < count; k++) {
    const index = order[k];
    const ix = index % grid;
    const iz = (index - ix) / grid;
    const receiver = lowestNeighbour(filled, grid, ix, iz);
    receivers[index] = receiver;
    if (receiver >= 0) accumulation[receiver] += accumulation[index];
  }

  const flow = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    if (heights[i] <= seaLevel + RIVER_OCEAN_EPSILON || receivers[i] < 0) {
      continue;
    }
    const gathered = accumulation[i];
    if (gathered < threshold) continue;

    const span = Math.log(gathered / threshold) / Math.log(RIVER_WIDTH_SPAN);
    flow[i] = clamp01(0.3 + 0.7 * clamp01(span));
  }

  return flow;
}

function colorBiomes(
  preset: TerrainPreset,
  palette: PaletteRgb,
  heights: Float32Array,
  moisture: Float32Array,
  flow: Float32Array,
  detailNoise: NoiseFunction2D,
  grid: number,
  heightScale: number,
  cellSize: number,
): Uint8Array {
  const count = grid * grid;
  const colors = new Uint8Array(count * 3);
  const last = grid - 1;

  for (let iz = 0; iz < grid; iz++) {
    const v = (iz / last) * 2 - 1;
    const row = iz * grid;

    for (let ix = 0; ix < grid; ix++) {
      const u = (ix / last) * 2 - 1;
      const index = row + ix;
      const height = heights[index];
      let color: RGB;

      if (height < preset.seaLevel) {
        // Shallow turquoise shelf near coasts, deep navy toward the edges.
        const depth = Math.pow(clamp01(height / preset.seaLevel), 1.7);
        color = mix(palette.deepWater, palette.shallowWater, depth);
      } else {
        const aboveSea = height - preset.seaLevel;
        const left = heights[row + Math.max(ix - 1, 0)];
        const right = heights[row + Math.min(ix + 1, last)];
        const up = heights[Math.max(iz - 1, 0) * grid + ix];
        const down = heights[Math.min(iz + 1, last) * grid + ix];
        // Central-difference slope in world units, normalized so 1 = cliff.
        const slopeX = ((right - left) / 2 / cellSize) * heightScale;
        const slopeZ = ((down - up) / 2 / cellSize) * heightScale;
        const steep = clamp01(Math.hypot(slopeX, slopeZ) / CLIFF_SLOPE);

        const forestMix =
          smoothstep(0.44, 0.68, moisture[index]) * (1 - steep * 0.5);
        color = mix(palette.lowland, palette.forest, forestMix);

        const sandMix = 1 - smoothstep(0.01, 0.042, aboveSea);
        color = mix(color, palette.sand, sandMix * 0.92);

        const rockMix = Math.max(
          smoothstep(preset.rockLine - 0.05, preset.rockLine + 0.1, height),
          smoothstep(0.5, 0.92, steep) * 0.82,
        );
        color = mix(color, palette.rock, rockMix);

        if (preset.snowLine <= 1) {
          const snowNoise = detailNoise(u * 2.4 + 11.2, v * 2.4 + 4.7) * 0.04;
          const snowMix = clamp01(
            smoothstep(
              preset.snowLine - 0.05,
              preset.snowLine + 0.04,
              height + snowNoise - steep * 0.07,
            ) *
              (1 - steep * 0.4),
          );
          color = mix(color, palette.snow, snowMix);
        }

        // Subtle albedo variation keeps large areas from looking flat.
        const variation = detailNoise(u * 4.5 + 2.6, v * 4.5 - 6.1) * 0.5 + 0.5;
        const lightness = 0.92 + variation * 0.16;
        color = [
          color[0] * lightness,
          color[1] * lightness,
          color[2] * lightness,
        ];
      }

      const river = flow[index];
      if (river > 0) {
        color = mix(color, palette.river, clamp01(0.38 + river * 0.5));
      }

      colors[index * 3] = Math.round(clamp(color[0], 0, 255));
      colors[index * 3 + 1] = Math.round(clamp(color[1], 0, 255));
      colors[index * 3 + 2] = Math.round(clamp(color[2], 0, 255));
    }
  }

  return colors;
}

/**
 * Build a complete terrain field synchronously. The worker wraps this function
 * so the main thread stays free; tests and tools can call it directly.
 */
export function generateTerrain(rawSettings: TerrainSettings): TerrainData {
  const settings = normalizeTerrainSettings(rawSettings);
  const preset = getTerrainPreset(settings.preset);
  const palette = parsePalette(preset.palette);
  const grid = TERRAIN_GRID_SIZE;
  const count = grid * grid;
  const last = grid - 1;

  const heights = new Float32Array(count);
  const moisture = new Float32Array(count);

  const warpNoise = seededNoise(settings.seed, 1);
  const elevationNoise = seededNoise(settings.seed, 2);
  const ridgeNoise = seededNoise(settings.seed, 3);
  const moistureNoise = seededNoise(settings.seed, 4);
  const detailNoise = seededNoise(settings.seed, 5);

  for (let iz = 0; iz < grid; iz++) {
    const v = (iz / last) * 2 - 1;

    for (let ix = 0; ix < grid; ix++) {
      const u = (ix / last) * 2 - 1;
      const index = iz * grid + ix;

      // 1. Domain warp bends the noise field so coastlines are not round blobs.
      const warpX = fbm(warpNoise, u * 1.25 + 4.2, v * 1.25 - 2.7, 3, 0.5);
      const warpY = fbm(warpNoise, u * 1.25 - 6.4, v * 1.25 + 5.1, 3, 0.5);
      const nx = (u + preset.warp * warpX) * preset.frequency;
      const nz = (v + preset.warp * warpY) * preset.frequency;

      // 2. Blend rolling hills with a little ridged relief, then add fine detail.
      const rolling =
        fbm(elevationNoise, nx + 13.7, nz - 8.3, preset.octaves, preset.gain) *
          0.5 +
        0.5;
      const ridges = ridged(
        ridgeNoise,
        nx * 1.08 - 4.8,
        nz * 1.08 + 9.6,
        preset.octaves,
        preset.gain,
      );
      const detail = detailNoise(nx * 2.4, nz * 2.4) * 0.02;
      let elevation = lerp(rolling, ridges, preset.ridge) + detail;

      // 3. Island mask: land in the middle, open sea at the square edges.
      const wobble =
        fbm(warpNoise, u * 1.7 + 9.4, v * 1.7 - 3.8, 2, 0.5) * 0.17;
      const radius = preset.radius + wobble;
      const innerRadius = Math.max(0.04, radius - preset.coastSoftness);
      const mask = 1 - smoothstep(innerRadius, radius, Math.hypot(u, v));
      elevation *= mask;

      // 4. Remap into 0..1 heights; anything below seaLevel becomes sea floor.
      const raw = (elevation - preset.bias) * preset.contrast;
      heights[index] = softCeiling(raw);

      // 5. Climate layer: dry basins vs. lush valleys.
      const rainy =
        fbm(
          moistureNoise,
          nx * MOISTURE_FREQUENCY + 21.3,
          nz * MOISTURE_FREQUENCY - 17.1,
          3,
          0.5,
        ) *
          0.5 +
        0.5;
      moisture[index] = clamp01(rainy + preset.moistureBias);
    }
  }

  // Soften raw noise before routing water so river channels follow the same
  // rolling landforms the mesh displays.
  smoothHeights(heights, grid);

  const flow = computeRiverFlow(
    heights,
    grid,
    preset.seaLevel,
    preset.riverThreshold,
  );

  const colors = colorBiomes(
    preset,
    palette,
    heights,
    moisture,
    flow,
    detailNoise,
    grid,
    settings.heightScale,
    TERRAIN_SIZE / last,
  );

  let landCells = 0;
  let peakHeight = 0;
  let riverCells = 0;
  for (let i = 0; i < count; i++) {
    if (heights[i] >= preset.seaLevel) landCells++;
    if (heights[i] > peakHeight) peakHeight = heights[i];
    if (flow[i] > 0) riverCells++;
  }

  const stats: TerrainStats = {
    landShare: landCells / count,
    peakHeight,
    riverCells,
  };

  return {
    gridSize: grid,
    size: TERRAIN_SIZE,
    heightScale: settings.heightScale,
    seaLevel: preset.seaLevel,
    waterTint: preset.palette.waterTint,
    heights,
    colors,
    flow,
    stats,
  };
}
