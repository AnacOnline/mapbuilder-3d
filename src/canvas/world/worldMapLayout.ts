import { isInsideWorld, type WorldCell } from "../../world";

/** Pixel geometry of the top-down tile board inside a CSS-pixel canvas. */
export interface WorldMapLayout {
  /** Canvas size in CSS pixels. */
  width: number;
  height: number;
  gridSize: number;
  /** Side length of one cell in CSS pixels. */
  cellSize: number;
  /** Top-left corner of cell (0, 0) in CSS pixels. */
  originX: number;
  originY: number;
  /** Board side length: cellSize * gridSize. */
  boardSize: number;
}

/**
 * Fit a square tile board into the stage while leaving room for the floating
 * HUD: the 3D / 2D switch on top and the brush palette at the bottom.
 */
export function computeWorldMapLayout(
  width: number,
  height: number,
  gridSize: number,
): WorldMapLayout {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);

  const top = Math.min(56, Math.max(24, safeHeight * 0.08));
  const bottom = Math.min(92, Math.max(44, safeHeight * 0.13));
  const side = Math.min(32, Math.max(12, safeWidth * 0.05));
  const availableWidth = Math.max(1, safeWidth - side * 2);
  const availableHeight = Math.max(1, safeHeight - top - bottom);

  const rawCell =
    Math.min(availableWidth, availableHeight) / Math.max(1, gridSize);
  // Integer cell sizes keep grid lines crisp; fall back to fractional sizes
  // only when the stage is too small for whole pixels.
  const cellSize = rawCell >= 8 ? Math.floor(rawCell) : rawCell;
  const boardSize = cellSize * gridSize;
  const originX = Math.round(side + (availableWidth - boardSize) / 2);
  const originY = Math.round(top + (availableHeight - boardSize) / 2);

  return {
    width: safeWidth,
    height: safeHeight,
    gridSize,
    cellSize,
    originX,
    originY,
    boardSize,
  };
}

/** Convert a pointer position in CSS pixels to a grid cell, or null outside. */
export function worldMapPointToCell(
  layout: WorldMapLayout,
  x: number,
  y: number,
): WorldCell | null {
  const localX = x - layout.originX;
  const localY = y - layout.originY;
  if (
    localX < 0 ||
    localY < 0 ||
    localX >= layout.boardSize ||
    localY >= layout.boardSize
  ) {
    return null;
  }

  const col = Math.floor(localX / layout.cellSize);
  const row = Math.floor(localY / layout.cellSize);
  if (!isInsideWorld(layout.gridSize, col, row)) return null;
  return { col, row };
}
