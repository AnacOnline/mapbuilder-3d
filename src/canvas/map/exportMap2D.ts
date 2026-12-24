import { renderMap2D, type MapRenderOptions } from "./renderMap2D";

export type Map2DFormat = "jpeg" | "png";

export const MAP2D_RESOLUTIONS = [1024, 2048, 4096] as const;
export type Map2DResolution = (typeof MAP2D_RESOLUTIONS)[number];

export interface Map2DFormatDefinition {
  label: string;
  /** Short benefit line shown on the format card. */
  description: string;
  extension: string;
  mimeType: string;
  /** Encoder quality for lossy formats; ignored by PNG. */
  quality?: number;
}

export const MAP2D_FORMATS: Record<Map2DFormat, Map2DFormatDefinition> = {
  jpeg: {
    label: "JPEG",
    description: "Compact, game-ready",
    extension: "jpg",
    mimeType: "image/jpeg",
    quality: 0.93,
  },
  png: {
    label: "PNG",
    description: "Lossless, crisp edges",
    extension: "png",
    mimeType: "image/png",
  },
};

export type Map2DExportOptions = MapRenderOptions & {
  format: Map2DFormat;
};

function encodeCanvas(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("The browser could not encode the 2D map."));
      },
      mimeType,
      quality,
    );
  });
}

/**
 * Render and encode a downloadable 2D map. JPEG is the primary compact
 * format; PNG keeps sharp coastlines for editing or print.
 */
export async function exportMap2D(
  options: Map2DExportOptions,
): Promise<Blob> {
  const canvas = renderMap2D(options);
  try {
    return await encodeCanvas(
      canvas,
      MAP2D_FORMATS[options.format].mimeType,
      MAP2D_FORMATS[options.format].quality,
    );
  } finally {
    // Release the (up to 4096²) backing store as soon as encoding finishes.
    canvas.width = 0;
    canvas.height = 0;
  }
}
