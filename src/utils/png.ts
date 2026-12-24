import { zlibSync } from "fflate";

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10] as const;

let crcTable: Uint32Array | null = null;

function getCrcTable(): Uint32Array {
  if (crcTable) return crcTable;

  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let value = n;
    for (let bit = 0; bit < 8; bit++) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[n] = value >>> 0;
  }
  crcTable = table;
  return table;
}

function crc32(bytes: Uint8Array): number {
  const table = getCrcTable();
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint32(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

function createChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  writeUint32(chunk, 0, data.length);
  for (let i = 0; i < 4; i++) {
    chunk[4 + i] = type.charCodeAt(i);
  }
  chunk.set(data, 8);
  writeUint32(chunk, 8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}

/**
 * Encode straight RGBA pixels as a PNG (8-bit truecolour + alpha, filter 0).
 *
 * A minimal pure-JS writer that works in browsers, workers and Node without a
 * canvas, so 3D exports (OBJ terrain texture) can be generated and tested
 * deterministically. `zlibSync` from fflate supplies the compressed IDAT data.
 */
export function encodePngRgba(
  width: number,
  height: number,
  rgba: Uint8Array | Uint8ClampedArray,
): Uint8Array {
  if (width <= 0 || height <= 0) {
    throw new Error("PNG dimensions must be positive.");
  }
  if (rgba.length !== width * height * 4) {
    throw new Error("PNG pixel buffer does not match its dimensions.");
  }

  const stride = width * 4;
  const scanlines = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const target = y * (stride + 1);
    // Filter type 0 (None) keeps the encoder small; zlib handles compression.
    scanlines[target] = 0;
    scanlines.set(rgba.subarray(y * stride, (y + 1) * stride), target + 1);
  }

  const header = new Uint8Array(13);
  writeUint32(header, 0, width);
  writeUint32(header, 4, height);
  header[8] = 8; // bit depth
  header[9] = 6; // colour type: RGBA
  header[10] = 0; // compression method
  header[11] = 0; // filter method
  header[12] = 0; // no interlacing

  const idat = zlibSync(scanlines, { level: 6 });
  const chunks = [
    new Uint8Array(PNG_SIGNATURE),
    createChunk("IHDR", header),
    createChunk("IDAT", idat),
    createChunk("IEND", new Uint8Array(0)),
  ];

  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const png = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    png.set(chunk, offset);
    offset += chunk.length;
  }
  return png;
}
