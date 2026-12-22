import type { TerrainData } from "../../terrain/types";

export interface TerrainRasterOptions {
  /** Shade hills with a north-west light; turn off for a flat colour map. */
  shadeRelief?: boolean;
}

// Light from the upper-left (north-west) of the map, normalized so the dot
// product with a unit normal is directly the shading intensity.
const LIGHT_X = -0.551;
const LIGHT_Y = 0.721;
const LIGHT_Z = -0.421;

function smoothstep(edge0: number, edge1: number, value: number): number {
  let t = (value - edge0) / (edge1 - edge0);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  t = t * t * (3 - 2 * t);
  return t;
}

/**
 * Rasterize a terrain field into straight RGBA pixels for a top-down map.
 *
 * Every pixel bilinearly blends the four nearest grid samples for both colour
 * and height. The height gradient gives a surface normal, and a dot product
 * with a fixed north-west light produces relief shading. Water stays flat and
 * slightly below shore level blends smoothly into shaded land.
 *
 * Kept free of Canvas/DOM APIs so it can be tested and reused anywhere.
 */
export function renderTerrainRaster(
  data: TerrainData,
  width: number,
  height: number,
  options: TerrainRasterOptions = {},
): Uint8ClampedArray<ArrayBuffer> {
  const { shadeRelief = true } = options;
  const { gridSize, size, heights, colors, heightScale, seaLevel } = data;
  const last = gridSize - 1;
  const output = new Uint8ClampedArray(width * height * 4);

  // Samples land cell-centred so coastlines are not shifted half a pixel.
  const xStep = last / width;
  const zStep = last / height;
  const colCell = new Int32Array(width);
  const colFrac = new Float32Array(width);

  for (let px = 0; px < width; px++) {
    const fx = (px + 0.5) * xStep;
    const cell = Math.min(last - 1, Math.floor(fx));
    colCell[px] = cell;
    colFrac[px] = fx - cell;
  }

  // Convert a height change per grid cell into world-space rise/run.
  const slopeScale = (heightScale * last) / size;
  const landRamp = 0.035;

  let cursor = 0;
  for (let py = 0; py < height; py++) {
    const fz = (py + 0.5) * zStep;
    const row = Math.min(last - 1, Math.floor(fz));
    const tz = fz - row;
    const row0 = row * gridSize;
    const row1 = row0 + gridSize;

    for (let px = 0; px < width; px++) {
      const x0 = colCell[px];
      const tx = colFrac[px];
      const i00 = row0 + x0;
      const i10 = i00 + 1;
      const i01 = row1 + x0;
      const i11 = i01 + 1;

      const w00 = (1 - tx) * (1 - tz);
      const w10 = tx * (1 - tz);
      const w01 = (1 - tx) * tz;
      const w11 = tx * tz;

      const c00 = i00 * 3;
      const c10 = i10 * 3;
      const c01 = i01 * 3;
      const c11 = i11 * 3;

      let red =
        colors[c00] * w00 +
        colors[c10] * w10 +
        colors[c01] * w01 +
        colors[c11] * w11;
      let green =
        colors[c00 + 1] * w00 +
        colors[c10 + 1] * w10 +
        colors[c01 + 1] * w01 +
        colors[c11 + 1] * w11;
      let blue =
        colors[c00 + 2] * w00 +
        colors[c10 + 2] * w10 +
        colors[c01 + 2] * w01 +
        colors[c11 + 2] * w11;

      if (shadeRelief) {
        const h00 = heights[i00];
        const h10 = heights[i10];
        const h01 = heights[i01];
        const h11 = heights[i11];
        const sampleHeight =
          (h00 * (1 - tx) + h10 * tx) * (1 - tz) +
          (h01 * (1 - tx) + h11 * tx) * tz;

        // Water stays matte; shading eases in just above sea level.
        const land = smoothstep(seaLevel, seaLevel + landRamp, sampleHeight);
        if (land > 0) {
          const dhdx =
            ((h10 - h00) * (1 - tz) + (h11 - h01) * tz) * slopeScale;
          const dhdz =
            ((h01 - h00) * (1 - tx) + (h11 - h10) * tx) * slopeScale;

          // Surface normal of y = h(x, z) is proportional to (-dh/dx, 1, -dh/dz).
          const inverseLength = 1 / Math.sqrt(dhdx * dhdx + dhdz * dhdz + 1);
          const dot =
            (-dhdx * LIGHT_X + LIGHT_Y - dhdz * LIGHT_Z) * inverseLength;
          // Flat ground stays at 1; sun-facing slopes brighten, far sides darken.
          let shade = 1 + (dot - LIGHT_Y) * 0.95;
          shade = Math.min(1.28, Math.max(0.58, shade));
          shade = 1 + (shade - 1) * land;

          red *= shade;
          green *= shade;
          blue *= shade;
        }
      }

      output[cursor] = red > 255 ? 255 : red < 0 ? 0 : red;
      output[cursor + 1] = green > 255 ? 255 : green < 0 ? 0 : green;
      output[cursor + 2] = blue > 255 ? 255 : blue < 0 ? 0 : blue;
      output[cursor + 3] = 255;
      cursor += 4;
    }
  }

  return output;
}
