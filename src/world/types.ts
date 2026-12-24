import type { ObjectColor } from "../utils/sceneCatalog";

/** Tile-world grid sizes offered in the editor, in cells per side. */
export const WORLD_GRID_SIZES = [16, 24, 32] as const;
export type WorldGridSize = (typeof WORLD_GRID_SIZES)[number];
export const WORLD_DEFAULT_GRID_SIZE: WorldGridSize = 24;

/** Every cell value a tile world can hold, including empty void. */
export const WORLD_TILE_KINDS = [
  "void",
  "floor",
  "grass",
  "road",
  "wall",
  "entry",
  "exit",
  "house",
] as const;
export type WorldTileKind = (typeof WORLD_TILE_KINDS)[number];

/** Brushes the user can paint with; "erase" writes void cells. */
export type WorldBrush = "erase" | Exclude<WorldTileKind, "void">;

/** Single-character codes used in project files and game exports. */
export const WORLD_FACINGS = ["n", "e", "s", "w"] as const;
export type WorldFacing = (typeof WORLD_FACINGS)[number];

export const CHARACTER_STYLES = ["3d", "2d"] as const;
export type CharacterStyle = (typeof CHARACTER_STYLES)[number];

/** Plain grid coordinate; col grows east, row grows south. */
export interface WorldCell {
  col: number;
  row: number;
}

/** A person placed on the tile map, rendered as a 3D figure or 2D token. */
export interface WorldCharacter {
  id: string;
  name: string;
  style: CharacterStyle;
  color: ObjectColor;
  col: number;
  row: number;
  facing: WorldFacing;
}

/** Minimal world snapshot the Three.js surface needs to rebuild its tiles. */
export interface WorldMapData {
  gridSize: WorldGridSize;
  cells: readonly WorldTileKind[];
}

export const WORLD_PROTOTYPE_IDS = [
  "blank",
  "maze",
  "neighborhood",
] as const;
export type WorldPrototypeId = (typeof WORLD_PROTOTYPE_IDS)[number];
