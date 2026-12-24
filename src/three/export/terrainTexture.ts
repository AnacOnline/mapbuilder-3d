import type { TerrainData } from "../../terrain/types";
import { encodePngRgba } from "../../utils/png";

/** Default side length of the baked OBJ terrain albedo texture. */
export const TERRAIN_TEXTURE_SIZE = 1024;

/**
 * Upsample the 97×97 terrain vertex colours into a square RGBA texture using
 * bilinear interpolation. No lighting is baked in: the 3D engine lights the
 * OBJ mesh, so the texture only carries biome colour. Grid row 0 (north) maps
 * to the top of the image, matching the mesh UVs written by the OBJ exporter.
 */
export function buildTerrainAlbedoRgba(
  data: TerrainData,
  size = TERRAIN_TEXTURE_SIZE,
): Uint8Array {
  const { gridSize, colors } = data;
  const last = gridSize - 1;
  const pixels = new Uint8Array(size * size * 4);
  const step = last / size;

  let cursor = 0;
  for (let py = 0; py < size; py++) {
    const fz = (py + 0.5) * step;
    const z0 = Math.min(last - 1, Math.floor(fz));
    const tz = fz - z0;
    const row0 = z0 * gridSize;
    const row1 = row0 + gridSize;

    for (let px = 0; px < size; px++) {
      const fx = (px + 0.5) * step;
      const x0 = Math.min(last - 1, Math.floor(fx));
      const tx = fx - x0;

      const i00 = (row0 + x0) * 3;
      const i10 = (row0 + x0 + 1) * 3;
      const i01 = (row1 + x0) * 3;
      const i11 = (row1 + x0 + 1) * 3;

      const w00 = (1 - tx) * (1 - tz);
      const w10 = tx * (1 - tz);
      const w01 = (1 - tx) * tz;
      const w11 = tx * tz;

      pixels[cursor] =
        colors[i00] * w00 +
        colors[i10] * w10 +
        colors[i01] * w01 +
        colors[i11] * w11;
      pixels[cursor + 1] =
        colors[i00 + 1] * w00 +
        colors[i10 + 1] * w10 +
        colors[i01 + 1] * w01 +
        colors[i11 + 1] * w11;
      pixels[cursor + 2] =
        colors[i00 + 2] * w00 +
        colors[i10 + 2] * w10 +
        colors[i01 + 2] * w01 +
        colors[i11 + 2] * w11;
      pixels[cursor + 3] = 255;
      cursor += 4;
    }
  }

  return pixels;
}

/** Encode the terrain albedo as PNG bytes for the OBJ ZIP package. */
export function buildTerrainAlbedoPng(
  data: TerrainData,
  size = TERRAIN_TEXTURE_SIZE,
): Uint8Array {
  return encodePngRgba(size, size, buildTerrainAlbedoRgba(data, size));
}
