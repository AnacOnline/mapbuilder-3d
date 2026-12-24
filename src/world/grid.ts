import {
  WORLD_TILE_CODE_TO_KIND,
  WORLD_TILE_DEFINITIONS,
  getBrushTileKind,
  getWorldTileDefinition,
} from "./catalog";
import type {
  WorldBrush,
  WorldCell,
  WorldTileKind,
} from "./types";

/** World units covered by one tile cell. */
export const WORLD_TILE_SIZE = 1;

export function cellIndex(gridSize: number, col: number, row: number): number {
  return row * gridSize + col;
}

export function isInsideWorld(
  gridSize: number,
  col: number,
  row: number,
): boolean {
  return (
    Number.isInteger(col) &&
    Number.isInteger(row) &&
    col >= 0 &&
    row >= 0 &&
    col < gridSize &&
    row < gridSize
  );
}

/** Flat row-major grid filled with empty void cells. */
export function createEmptyWorldCells(
  gridSize: number,
): WorldTileKind[] {
  return new Array<WorldTileKind>(gridSize * gridSize).fill("void");
}

/** Read one cell; out-of-bounds coordinates safely return void. */
export function getWorldCell(
  cells: readonly WorldTileKind[],
  gridSize: number,
  col: number,
  row: number,
): WorldTileKind {
  if (!isInsideWorld(gridSize, col, row)) return "void";
  return cells[cellIndex(gridSize, col, row)] ?? "void";
}

/**
 * Immutable single-cell paint. Returns the same array when nothing changes so
 * React can skip a render and the Three.js surface can skip a rebuild.
 */
export function setWorldCell(
  cells: readonly WorldTileKind[],
  gridSize: number,
  col: number,
  row: number,
  kind: WorldTileKind,
): readonly WorldTileKind[] {
  if (!isInsideWorld(gridSize, col, row)) return cells;
  const index = cellIndex(gridSize, col, row);
  if (cells[index] === kind) return cells;

  const next = cells.slice();
  next[index] = kind;
  return next;
}

/** World-space centre of a cell. Row 0 is north (-Z), col 0 is west (-X). */
export function cellToWorld(
  gridSize: number,
  col: number,
  row: number,
): { x: number; z: number } {
  const half = (gridSize - 1) / 2;
  return {
    x: (col - half) * WORLD_TILE_SIZE,
    z: (row - half) * WORLD_TILE_SIZE,
  };
}

/** Cell containing a world x/z point, or null when outside the tile grid. */
export function worldToCell(
  gridSize: number,
  x: number,
  z: number,
): WorldCell | null {
  const col = Math.floor(x / WORLD_TILE_SIZE + gridSize / 2);
  const row = Math.floor(z / WORLD_TILE_SIZE + gridSize / 2);
  if (col < 0 || row < 0 || col >= gridSize || row >= gridSize) return null;
  return { col, row };
}

export function isWalkableWorldCell(
  cells: readonly WorldTileKind[],
  gridSize: number,
  col: number,
  row: number,
): boolean {
  if (!isInsideWorld(gridSize, col, row)) return false;
  return getWorldTileDefinition(getWorldCell(cells, gridSize, col, row)).walkable;
}

/** All cells holding a given tile kind, in row-major order. */
export function findWorldCells(
  cells: readonly WorldTileKind[],
  gridSize: number,
  kind: WorldTileKind,
): WorldCell[] {
  const matches: WorldCell[] = [];
  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      if (cells[cellIndex(gridSize, col, row)] === kind) {
        matches.push({ col, row });
      }
    }
  }
  return matches;
}

export interface WorldSummary {
  /** Built cells (everything except void). */
  tiles: number;
  walkable: number;
  entries: number;
  exits: number;
  houses: number;
  walls: number;
}

/** Counts used by the World tab, Scene panel and status bar. */
export function summarizeWorld(
  cells: readonly WorldTileKind[],
): WorldSummary {
  const summary: WorldSummary = {
    tiles: 0,
    walkable: 0,
    entries: 0,
    exits: 0,
    houses: 0,
    walls: 0,
  };

  for (const kind of cells) {
    if (kind === "void") continue;
    summary.tiles++;
    if (WORLD_TILE_DEFINITIONS[kind].walkable) summary.walkable++;
    if (kind === "entry") summary.entries++;
    else if (kind === "exit") summary.exits++;
    else if (kind === "house") summary.houses++;
    else if (kind === "wall") summary.walls++;
  }

  return summary;
}

/** Convert a cell list to single-character rows for project and game files. */
export function encodeWorldRows(
  cells: readonly WorldTileKind[],
  gridSize: number,
): string[] {
  const rows: string[] = [];
  for (let row = 0; row < gridSize; row++) {
    let line = "";
    for (let col = 0; col < gridSize; col++) {
      line += getWorldTileDefinition(
        getWorldCell(cells, gridSize, col, row),
      ).code;
    }
    rows.push(line);
  }
  return rows;
}

/**
 * Strict decoder for previously validated rows. Throws a descriptive error so
 * callers can convert it into a friendly project-file message.
 */
export function parseWorldRows(
  rows: readonly string[],
  gridSize: number,
): WorldTileKind[] {
  if (rows.length !== gridSize) {
    throw new Error(
      `Expected ${gridSize} tile rows but found ${rows.length}.`,
    );
  }

  const cells = createEmptyWorldCells(gridSize);
  for (let row = 0; row < gridSize; row++) {
    const line = rows[row];
    if (typeof line !== "string" || line.length !== gridSize) {
      throw new Error(
        `Row ${row + 1} must contain exactly ${gridSize} tile codes.`,
      );
    }
    for (let col = 0; col < gridSize; col++) {
      const kind = WORLD_TILE_CODE_TO_KIND[line[col]];
      if (!kind) {
        throw new Error(
          `Row ${row + 1}, column ${col + 1} has an unknown tile code "${line[col]}".`,
        );
      }
      cells[row * gridSize + col] = kind;
    }
  }
  return cells;
}

/**
 * Resize a grid while keeping overlapping tiles. Coordinates are anchored at
 * the north-west (top-left) corner, matching how the rows are written to disk.
 */
export function resizeWorldCells(
  cells: readonly WorldTileKind[],
  fromSize: number,
  toSize: number,
): WorldTileKind[] {
  if (fromSize === toSize) return cells.slice();

  const next = createEmptyWorldCells(toSize);
  const limit = Math.min(fromSize, toSize);
  for (let row = 0; row < limit; row++) {
    for (let col = 0; col < limit; col++) {
      next[row * toSize + col] = getWorldCell(cells, fromSize, col, row);
    }
  }
  return next;
}

export function paintCellWithBrush(
  cells: readonly WorldTileKind[],
  gridSize: number,
  col: number,
  row: number,
  brush: WorldBrush,
): readonly WorldTileKind[] {
  return setWorldCell(
    cells,
    gridSize,
    col,
    row,
    getBrushTileKind(brush),
  );
}
