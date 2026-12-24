import {
  WORLD_TILE_DEFINITIONS,
  cellIndex,
  getWorldBrushOption,
  type WorldBrush,
  type WorldCell,
  type WorldCharacter,
  type WorldTileKind,
} from "../../world";
import { drawWorldCharacter } from "./drawWorldCharacter";
import type { WorldMapLayout } from "./worldMapLayout";

/** Tile data the 2D map renders; matches the builder's `world` slice. */
export interface WorldMapScene {
  gridSize: number;
  cells: readonly WorldTileKind[];
  characters: readonly WorldCharacter[];
  activeCharacterId: string | null;
}

/** Cursor feedback drawn on top of the tiles. */
export interface WorldMapOverlay {
  hover: WorldCell | null;
  brush: WorldBrush;
  /** True while the pointer is erasing (right button held). */
  erasing?: boolean;
}

const ROAD_LIKE: ReadonlySet<WorldTileKind> = new Set([
  "road",
  "entry",
  "exit",
]);

/** `#rrggbb` + alpha → `rgba(...)` so palette colours can be tinted freely. */
function rgba(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

/** Stable pseudo-random 0..1 per cell so tile details never flicker. */
function cellNoise(col: number, row: number, salt: number): number {
  let hash =
    Math.imul(col + 374761393, 668265263) ^
    Math.imul(row + 1274126177, 2246822519) ^
    salt;
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 0xffffffff;
}

/**
 * Render the whole tile world from above into a 2D canvas context that is
 * already scaled to CSS pixels. Pure function of its arguments: the React
 * host calls it on every relevant state change, and the PNG exporter can call
 * it at any resolution later.
 */
export function drawWorldMap(
  ctx: CanvasRenderingContext2D,
  layout: WorldMapLayout,
  scene: WorldMapScene,
  overlay: WorldMapOverlay,
): void {
  const { width, height, originX, originY, boardSize } = layout;

  ctx.clearRect(0, 0, width, height);
  drawBackdrop(ctx, width, height);
  drawBoardBase(ctx, layout, scene.cells);
  drawTiles(ctx, layout, scene.cells);
  drawHover(ctx, layout, overlay);
  drawCharacters(ctx, layout, scene);

  // Frame the board last so it stays crisp above tiles, hover and tokens.
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 1;
  ctx.strokeRect(originX + 0.5, originY + 0.5, boardSize - 1, boardSize - 1);
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  ctx.fillStyle = "#0a1613";
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(
    width / 2,
    height / 2,
    0,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.65,
  );
  glow.addColorStop(0, "rgba(86, 152, 132, 0.16)");
  glow.addColorStop(0.55, "rgba(52, 104, 89, 0.06)");
  glow.addColorStop(1, "rgba(10, 22, 19, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
}

function drawBoardBase(
  ctx: CanvasRenderingContext2D,
  layout: WorldMapLayout,
  cells: readonly WorldTileKind[],
): void {
  const { originX, originY, boardSize, cellSize, gridSize } = layout;

  // Floating plate with a soft drop shadow behind the grid.
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#0c1b17";
  ctx.beginPath();
  ctx.roundRect(originX - 8, originY - 8, boardSize + 16, boardSize + 16, 10);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(
    originX - 7.5,
    originY - 7.5,
    boardSize + 15,
    boardSize + 15,
    10,
  );
  ctx.stroke();

  // Subtle checker under empty cells so the grid reads even when blank.
  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      if (cells[cellIndex(gridSize, col, row)] !== "void") continue;
      const x0 = Math.round(originX + col * cellSize);
      const x1 = Math.round(originX + (col + 1) * cellSize);
      const y0 = Math.round(originY + row * cellSize);
      const y1 = Math.round(originY + (row + 1) * cellSize);
      ctx.fillStyle = (col + row) % 2 === 0 ? "#10211c" : "#0d1c17";
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
  }

  // Inner grid lines: visible on void cells, covered by built tiles.
  ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let index = 1; index < gridSize; index++) {
    const x = Math.round(originX + index * cellSize) + 0.5;
    ctx.moveTo(x, originY);
    ctx.lineTo(x, originY + boardSize);
    const y = Math.round(originY + index * cellSize) + 0.5;
    ctx.moveTo(originX, y);
    ctx.lineTo(originX + boardSize, y);
  }
  ctx.stroke();
}

function drawTiles(
  ctx: CanvasRenderingContext2D,
  layout: WorldMapLayout,
  cells: readonly WorldTileKind[],
): void {
  const { originX, originY, cellSize, gridSize } = layout;

  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      const kind = cells[cellIndex(gridSize, col, row)];
      if (!kind || kind === "void") continue;

      const x0 = Math.round(originX + col * cellSize);
      const x1 = Math.round(originX + (col + 1) * cellSize);
      const y0 = Math.round(originY + row * cellSize);
      drawTile(ctx, kind, x0, y0, x1 - x0, col, row, cells, gridSize);
    }
  }
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  kind: WorldTileKind,
  x: number,
  y: number,
  size: number,
  col: number,
  row: number,
  cells: readonly WorldTileKind[],
  gridSize: number,
): void {
  const definition = WORLD_TILE_DEFINITIONS[kind];

  ctx.save();
  ctx.fillStyle = definition.color;
  ctx.fillRect(x, y, size, size);

  switch (kind) {
    case "floor":
      drawFloorTile(ctx, x, y, size, col, row);
      break;
    case "grass":
      drawGrassTile(ctx, x, y, size, col, row);
      break;
    case "road":
      drawRoadTile(ctx, x, y, size, col, row, cells, gridSize);
      break;
    case "wall":
      drawWallTile(ctx, x, y, size);
      break;
    case "entry":
      drawEntryTile(ctx, x, y, size);
      break;
    case "exit":
      drawExitTile(ctx, x, y, size);
      break;
    case "house":
      drawHouseTile(ctx, x, y, size);
      break;
    default:
      break;
  }

  // Crisp cell edge in the tile's darker tone keeps tiles readable as a grid.
  ctx.strokeStyle = rgba(definition.edgeColor, 0.62);
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
  ctx.restore();
}

function drawFloorTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  col: number,
  row: number,
): void {
  const definition = WORLD_TILE_DEFINITIONS.floor;
  if ((col + row) % 2 === 1) {
    ctx.fillStyle = rgba(definition.edgeColor, 0.16);
    ctx.fillRect(x, y, size, size);
  }
  if (size >= 12) {
    const inset = Math.max(2, Math.round(size * 0.16));
    const line = Math.max(1, Math.round(size * 0.07));
    ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
    ctx.fillRect(x + inset, y + inset, size - inset * 2, line);
    ctx.fillStyle = rgba(definition.edgeColor, 0.42);
    ctx.fillRect(x + inset, y + size - inset - line, size - inset * 2, line);
  }
}

function drawGrassTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  col: number,
  row: number,
): void {
  const definition = WORLD_TILE_DEFINITIONS.grass;
  if ((col + row) % 2 === 1) {
    ctx.fillStyle = rgba(definition.accentColor, 0.16);
    ctx.fillRect(x, y, size, size);
  }
  if (size < 9) return;

  const blades = size >= 18 ? 3 : 2;
  for (let index = 0; index < blades; index++) {
    const tx = x + (0.18 + 0.64 * cellNoise(col, row, index * 2 + 1)) * size;
    const ty = y + (0.2 + 0.62 * cellNoise(col, row, index * 2 + 2)) * size;
    const radius = Math.max(1.1, size * 0.085);
    ctx.fillStyle =
      index % 2 === 0
        ? rgba(definition.edgeColor, 0.8)
        : rgba(definition.accentColor, 0.9);
    ctx.beginPath();
    ctx.arc(tx, ty, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRoadTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  col: number,
  row: number,
  cells: readonly WorldTileKind[],
  gridSize: number,
): void {
  const definition = WORLD_TILE_DEFINITIONS.road;

  if (size >= 12) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    for (let index = 0; index < 2; index++) {
      const tx = x + cellNoise(col, row, 11 + index) * size;
      const ty = y + cellNoise(col, row, 21 + index) * size;
      ctx.fillRect(Math.round(tx), Math.round(ty), 1, 1);
    }
  }

  const isRoadAt = (targetCol: number, targetRow: number) =>
    targetCol >= 0 &&
    targetRow >= 0 &&
    targetCol < gridSize &&
    targetRow < gridSize &&
    ROAD_LIKE.has(cells[targetRow * gridSize + targetCol]);

  const horizontal = isRoadAt(col - 1, row) || isRoadAt(col + 1, row);
  const vertical = isRoadAt(col, row - 1) || isRoadAt(col, row + 1);
  // Crossings stay unmarked so the intersection reads cleanly.
  if (horizontal && vertical) return;
  if (!horizontal && !vertical) return;

  const markWidth = Math.max(1.5, size * 0.085);
  const markLength = size * 0.42;
  ctx.fillStyle = rgba(definition.accentColor, 0.9);
  if (horizontal) {
    ctx.fillRect(
      x + (size - markLength) / 2,
      y + size / 2 - markWidth / 2,
      markLength,
      markWidth,
    );
  } else {
    ctx.fillRect(
      x + size / 2 - markWidth / 2,
      y + (size - markLength) / 2,
      markWidth,
      markLength,
    );
  }
}

function drawWallTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  const definition = WORLD_TILE_DEFINITIONS.wall;
  const pad = Math.max(1, Math.round(size * 0.07));
  const top = size - pad * 2;
  const edge = Math.max(1, Math.round(size * 0.06));
  const shade = Math.max(1, Math.round(size * 0.08));

  // Raised block: dark side colour shows as a rim around a lighter top face.
  ctx.fillStyle = definition.color;
  ctx.fillRect(x + pad, y + pad, top, top);

  ctx.fillStyle = rgba(definition.accentColor, 0.85);
  ctx.fillRect(x + pad, y + pad, top, edge);
  ctx.fillRect(x + pad, y + pad, edge, top);

  ctx.fillStyle = "rgba(20, 34, 29, 0.35)";
  ctx.fillRect(x + pad, y + size - pad - shade, top, shade);
  ctx.fillRect(x + size - pad - shade, y + pad, shade, top);

  if (size >= 16) {
    // Simple brick courses so long walls read as masonry from above.
    const midY = Math.round(y + size / 2) + 0.5;
    const midX = Math.round(x + size / 2) + 0.5;
    const leftX = Math.round(x + size * 0.27) + 0.5;
    const rightX = Math.round(x + size * 0.73) + 0.5;
    ctx.strokeStyle = rgba(definition.edgeColor, 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + pad + 1, midY);
    ctx.lineTo(x + size - pad - 1, midY);
    ctx.moveTo(midX, y + pad + 1);
    ctx.lineTo(midX, midY);
    ctx.moveTo(leftX, midY);
    ctx.lineTo(leftX, y + size - pad - 1);
    ctx.moveTo(rightX, midY);
    ctx.lineTo(rightX, y + size - pad - 1);
    ctx.stroke();
  }
}

function drawEntryTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  const definition = WORLD_TILE_DEFINITIONS.entry;
  const pad = Math.max(1, Math.round(size * 0.1));
  const centerX = x + size / 2;
  const ink = "#4a2a0d";

  ctx.fillStyle = rgba(definition.accentColor, 0.3);
  ctx.fillRect(x + pad, y + pad, size - pad * 2, size - pad * 2);

  ctx.strokeStyle = ink;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1.6, size * 0.1);

  // Threshold bar plus an arrow stepping into the map (pointing north).
  ctx.beginPath();
  ctx.moveTo(x + size * 0.28, y + size * 0.78);
  ctx.lineTo(x + size * 0.72, y + size * 0.78);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(centerX, y + size * 0.68);
  ctx.lineTo(centerX, y + size * 0.35);
  ctx.moveTo(centerX - size * 0.17, y + size * 0.51);
  ctx.lineTo(centerX, y + size * 0.33);
  ctx.lineTo(centerX + size * 0.17, y + size * 0.51);
  ctx.stroke();
}

function drawExitTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  const definition = WORLD_TILE_DEFINITIONS.exit;
  const pad = Math.max(1, Math.round(size * 0.1));
  const poleX = x + size * 0.36;
  const ink = "#0f4a46";

  ctx.fillStyle = rgba(definition.accentColor, 0.3);
  ctx.fillRect(x + pad, y + pad, size - pad * 2, size - pad * 2);

  ctx.strokeStyle = ink;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1.6, size * 0.095);
  ctx.beginPath();
  ctx.moveTo(poleX, y + size * 0.24);
  ctx.lineTo(poleX, y + size * 0.78);
  ctx.stroke();

  // Pennant flag: the goal marker for explorers.
  ctx.beginPath();
  ctx.moveTo(poleX, y + size * 0.26);
  ctx.lineTo(x + size * 0.74, y + size * 0.37);
  ctx.lineTo(poleX, y + size * 0.49);
  ctx.closePath();
  ctx.fillStyle = "#f4fffd";
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1.2, size * 0.06);
  ctx.stroke();
}

function drawHouseTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  const definition = WORLD_TILE_DEFINITIONS.house;
  const pad = Math.max(1, Math.round(size * 0.06));
  const roofX = x + pad;
  const roofY = y + pad;
  const roofWidth = size - pad * 2;
  const roofHeight = size - pad * 2;
  const ridgeY = roofY + roofHeight / 2;

  // Gabled roof from above: two slopes meeting at a dark ridge beam.
  ctx.fillStyle = definition.color;
  ctx.fillRect(roofX, roofY, roofWidth, roofHeight);
  ctx.fillStyle = "rgba(46, 18, 12, 0.24)";
  ctx.fillRect(roofX, ridgeY, roofWidth, roofHeight / 2);

  if (size >= 12) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.fillRect(
      roofX + 1,
      roofY + 1,
      roofWidth - 2,
      Math.max(1, Math.round(size * 0.07)),
    );
  }

  const beam = Math.max(2, Math.round(size * 0.07));
  ctx.fillStyle = "#6d3326";
  ctx.fillRect(roofX, Math.round(ridgeY - beam / 2), roofWidth, beam);

  if (size >= 14) {
    const chimney = Math.max(3, Math.round(size * 0.17));
    const chimneyX =
      roofX + roofWidth - chimney - Math.max(1, Math.round(size * 0.12));
    const chimneyY = roofY + Math.max(1, Math.round(size * 0.12));
    ctx.fillStyle = definition.accentColor;
    ctx.fillRect(chimneyX, chimneyY, chimney, chimney);
    ctx.strokeStyle = rgba(definition.edgeColor, 0.9);
    ctx.lineWidth = 1;
    ctx.strokeRect(chimneyX + 0.5, chimneyY + 0.5, chimney - 1, chimney - 1);
  }
}

function drawHover(
  ctx: CanvasRenderingContext2D,
  layout: WorldMapLayout,
  overlay: WorldMapOverlay,
): void {
  const { hover, brush, erasing = false } = overlay;
  if (!hover) return;

  const { originX, originY, cellSize, gridSize } = layout;
  if (
    hover.col < 0 ||
    hover.row < 0 ||
    hover.col >= gridSize ||
    hover.row >= gridSize
  ) {
    return;
  }

  const option = getWorldBrushOption(brush);
  const erasePreview = erasing || option.id === "erase";
  const tint = erasePreview ? "#ff8b7e" : option.accentColor;
  const x0 = Math.round(originX + hover.col * cellSize);
  const x1 = Math.round(originX + (hover.col + 1) * cellSize);
  const y0 = Math.round(originY + hover.row * cellSize);
  const y1 = Math.round(originY + (hover.row + 1) * cellSize);
  const width = x1 - x0;
  const height = y1 - y0;

  ctx.save();
  ctx.fillStyle = rgba(tint, 0.32);
  ctx.fillRect(x0 + 1, y0 + 1, width - 2, height - 2);

  // Dark under-stroke plus a bright inner line stay visible on any tile.
  ctx.strokeStyle = "rgba(6, 14, 11, 0.8)";
  ctx.lineWidth = Math.max(3, cellSize * 0.12);
  ctx.strokeRect(x0 + 1.5, y0 + 1.5, width - 3, height - 3);
  ctx.strokeStyle = erasePreview ? "#ffd3cc" : "#fff1dc";
  ctx.lineWidth = Math.max(1.5, cellSize * 0.07);
  ctx.strokeRect(x0 + 1.5, y0 + 1.5, width - 3, height - 3);
  ctx.restore();
}

function drawCharacters(
  ctx: CanvasRenderingContext2D,
  layout: WorldMapLayout,
  scene: WorldMapScene,
): void {
  const { originX, originY, cellSize, gridSize } = layout;
  const { characters, activeCharacterId } = scene;

  for (const character of characters) {
    if (
      character.col < 0 ||
      character.row < 0 ||
      character.col >= gridSize ||
      character.row >= gridSize
    ) {
      continue;
    }
    const cx = originX + (character.col + 0.5) * cellSize;
    const cy = originY + (character.row + 0.5) * cellSize;
    drawWorldCharacter(
      ctx,
      cx,
      cy,
      cellSize,
      character,
      character.id === activeCharacterId,
    );
  }
}
