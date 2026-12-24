import type { SceneObject } from "../../state/builder";
import type { TerrainData } from "../../terrain/types";
import { OBJECT_COLOR_HEX } from "../../utils/sceneCatalog";
import { renderTerrainRaster } from "./renderTerrainRaster";

export interface MapRenderOptions {
  terrain: TerrainData;
  objects: readonly SceneObject[];
  /** Square output size in pixels (the terrain footprint is always square). */
  resolution: number;
  /** Draw top-down markers for visible scene objects (default true). */
  includeObjects?: boolean;
  /** Hillshade landforms (default true). */
  shadeRelief?: boolean;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

const OUTLINE: Rgb = { r: 8, g: 20, b: 16 };
const WHITE: Rgb = { r: 255, g: 255, b: 255 };

function hexToRgb(hex: string): Rgb {
  const value = hex.replace("#", "");
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function mixRgb(a: Rgb, b: Rgb, amount: number): Rgb {
  return {
    r: a.r + (b.r - a.r) * amount,
    g: a.g + (b.g - a.g) * amount,
    b: a.b + (b.b - a.b) * amount,
  };
}

function rgba(color: Rgb, alpha = 1): string {
  return `rgba(${Math.round(color.r)}, ${Math.round(color.g)}, ${Math.round(color.b)}, ${alpha})`;
}

/** Rounded-rectangle path without relying on roundRect support. */
function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function isRoundKind(object: SceneObject): boolean {
  return (
    object.kind === "cylinder" ||
    object.kind === "cone" ||
    object.kind === "sphere"
  );
}

/**
 * Draw one object as a clean top-down map marker: its footprint, rotated by
 * the object's Y rotation, shaded like a little token and outlined so it
 * stays readable on both bright hills and dark water.
 */
function drawObjectMarker(
  ctx: CanvasRenderingContext2D,
  object: SceneObject,
  centerX: number,
  centerY: number,
  worldScale: number,
  resolutionScale: number,
): void {
  const width = Math.max(2, object.size.width * Math.abs(object.scale.x) * worldScale);
  const depth = Math.max(2, object.size.depth * Math.abs(object.scale.z) * worldScale);
  const base = hexToRgb(OBJECT_COLOR_HEX[object.color]);
  const highlight = mixRgb(base, WHITE, 0.28);
  const shade = mixRgb(base, OUTLINE, 0.34);
  const round = isRoundKind(object);
  const fillAlpha = object.kind === "plane" ? 0.82 : 0.97;
  const outlineWidth = Math.max(1.25, 0.022 * worldScale);

  ctx.save();
  ctx.translate(centerX, centerY);
  // World +Y yaw turns +X toward -Z (up on a north-up map), which is the
  // opposite of Canvas 2D's clockwise-positive rotation, so negate it.
  ctx.rotate((-object.rotation.y * Math.PI) / 180);

  // Soft drop shadow falling to the lower-right, opposite the relief light.
  ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
  ctx.shadowBlur = 8 * resolutionScale;
  ctx.shadowOffsetX = 3 * resolutionScale;
  ctx.shadowOffsetY = 4 * resolutionScale;

  let fill: CanvasGradient;
  if (round) {
    fill = ctx.createRadialGradient(
      -width * 0.22,
      -depth * 0.26,
      0,
      0,
      0,
      Math.max(width, depth) * 0.62,
    );
    fill.addColorStop(0, rgba(highlight, fillAlpha));
    fill.addColorStop(1, rgba(shade, fillAlpha));
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(0, 0, width / 2, depth / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    fill = ctx.createLinearGradient(
      -width / 2,
      -depth / 2,
      width / 2,
      depth / 2,
    );
    fill.addColorStop(0, rgba(highlight, fillAlpha));
    fill.addColorStop(1, rgba(shade, fillAlpha));
    ctx.fillStyle = fill;
    const corner = Math.min(width, depth) * (object.kind === "plane" ? 0.025 : 0.1);
    roundedRectPath(ctx, -width / 2, -depth / 2, width, depth, corner);
    ctx.fill();
  }

  // From here on, only crisp foreground strokes: no more shadows.
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineJoin = "round";
  ctx.lineWidth = outlineWidth;
  ctx.strokeStyle = rgba(OUTLINE, 0.6);
  ctx.stroke();

  // Inner rim gives blocks, cylinders and cones a little top-face depth.
  if (object.kind !== "plane") {
    ctx.lineWidth = Math.max(1, worldScale * 0.011);
    ctx.strokeStyle = rgba(WHITE, 0.3);
    if (round) {
      ctx.beginPath();
      ctx.ellipse(0, 0, width * 0.34, depth * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const insetX = Math.min(width * 0.13, 0.34 * worldScale);
      const insetY = Math.min(depth * 0.13, 0.34 * worldScale);
      if (width > insetX * 2.5 && depth > insetY * 2.5) {
        roundedRectPath(
          ctx,
          -width / 2 + insetX,
          -depth / 2 + insetY,
          width - insetX * 2,
          depth - insetY * 2,
          Math.min(width, depth) * 0.06,
        );
        ctx.stroke();
      }
    }
  }

  // Cones get a small bright apex; spheres get a specular glint.
  if (object.kind === "cone") {
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.5, worldScale * 0.04), 0, Math.PI * 2);
    ctx.fillStyle = rgba(WHITE, 0.48);
    ctx.fill();
  } else if (object.kind === "sphere") {
    ctx.beginPath();
    ctx.ellipse(
      -width * 0.16,
      -depth * 0.18,
      width * 0.1,
      depth * 0.075,
      -0.5,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = rgba(WHITE, 0.34);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Composite visible scene objects over the terrain raster. Markers are drawn
 * bottom-up by Y position, matching how stacked pieces would overlap from
 * above. Only Y rotation affects the footprint; map markers are intentionally
 * a clean top-down abstraction rather than a full 3D render.
 */
function drawSceneObjects(
  ctx: CanvasRenderingContext2D,
  terrain: TerrainData,
  objects: readonly SceneObject[],
  resolution: number,
): void {
  const visible = objects
    .filter((object) => object.visible)
    .sort((a, b) => a.position.y - b.position.y);
  if (visible.length === 0) return;

  const worldScale = resolution / terrain.size;
  const half = terrain.size / 2;
  const toPixel = (world: number) => (world + half) * worldScale;
  const resolutionScale = resolution / 1024;

  for (const object of visible) {
    drawObjectMarker(
      ctx,
      object,
      toPixel(object.position.x),
      toPixel(object.position.z),
      worldScale,
      resolutionScale,
    );
  }
}

/**
 * Render the complete top-down 2D map as a square canvas.
 *
 * The base layer is rasterized per pixel (smooth coastlines at any export
 * size), then vector object markers are drawn on top at full crispness.
 */
export function renderMap2D(options: MapRenderOptions): HTMLCanvasElement {
  const {
    terrain,
    objects,
    resolution,
    includeObjects = true,
    shadeRelief = true,
  } = options;

  const canvas = document.createElement("canvas");
  canvas.width = resolution;
  canvas.height = resolution;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D canvas is not available in this browser.");
  }

  const pixels = renderTerrainRaster(terrain, resolution, resolution, {
    shadeRelief,
  });
  ctx.putImageData(new ImageData(pixels, resolution, resolution), 0, 0);

  if (includeObjects) {
    drawSceneObjects(ctx, terrain, objects, resolution);
  }

  return canvas;
}
