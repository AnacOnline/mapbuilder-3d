import {
  OBJECT_COLORS,
  OBJECT_COLOR_LABELS,
  type ObjectColor,
} from "../utils/sceneCatalog";
import { findWorldCells, getWorldCell, isInsideWorld } from "./grid";
import type {
  CharacterStyle,
  WorldCharacter,
  WorldFacing,
  WorldTileKind,
} from "./types";

export const MAX_CHARACTER_NAME_LENGTH = 40;

/** Long labels used in the character editor. */
export const CHARACTER_STYLE_LABELS: Record<CharacterStyle, string> = {
  "3d": "3D figurine",
  "2d": "2D token",
};

/** Compact badges used in lists and HUD chips. */
export const CHARACTER_STYLE_SHORT_LABELS: Record<CharacterStyle, string> = {
  "3d": "3D",
  "2d": "2D",
};

export const WORLD_FACING_LABELS: Record<WorldFacing, string> = {
  n: "North",
  e: "East",
  s: "South",
  w: "West",
};

/** Card readouts such as "3D · Amber · Col 12, Row 23" (1-based cells). */
export function describeCharacter(character: WorldCharacter): string {
  return `${CHARACTER_STYLE_SHORT_LABELS[character.style]} · ${
    OBJECT_COLOR_LABELS[character.color]
  } · Col ${character.col + 1}, Row ${character.row + 1}`;
}

/** Name shown in the UI; falls back while the name field is being cleared. */
export function getCharacterDisplayName(character: WorldCharacter): string {
  return character.name.trim() || "Unnamed explorer";
}

export function findCharacterById(
  characters: readonly WorldCharacter[],
  id: string | null,
): WorldCharacter | null {
  if (!id) return null;
  return characters.find((character) => character.id === id) ?? null;
}

/** Next / previous character in list order, wrapping around. */
export function getNextCharacter(
  characters: readonly WorldCharacter[],
  currentId: string | null,
  step: 1 | -1,
): WorldCharacter | null {
  if (characters.length === 0) return null;
  const index = characters.findIndex((character) => character.id === currentId);
  if (index === -1) {
    return step > 0 ? characters[0] : characters[characters.length - 1];
  }
  const nextIndex = (index + step + characters.length) % characters.length;
  return characters[nextIndex];
}

function createCharacterId(
  characters: readonly WorldCharacter[],
): string {
  const taken = new Set(characters.map((character) => character.id));
  let index = characters.length + 1;
  while (taken.has(`char-${index}`)) index++;
  return `char-${index}`;
}

function createCharacterName(characters: readonly WorldCharacter[]): string {
  const taken = new Set(characters.map((character) => character.name.trim()));
  let index = characters.length + 1;
  while (taken.has(`Explorer ${index}`)) index++;
  return `Explorer ${index}`;
}

/** Pick the least-used palette colour so a fresh cast stays varied. */
function pickNextColor(characters: readonly WorldCharacter[]): ObjectColor {
  const counts = new Map<ObjectColor, number>(
    OBJECT_COLORS.map((color) => [color, 0]),
  );
  for (const character of characters) {
    counts.set(character.color, (counts.get(character.color) ?? 0) + 1);
  }
  let best: ObjectColor = OBJECT_COLORS[0];
  let bestCount = Number.POSITIVE_INFINITY;
  for (const color of OBJECT_COLORS) {
    const count = counts.get(color) ?? 0;
    if (count < bestCount) {
      best = color;
      bestCount = count;
    }
  }
  return best;
}

const NEIGHBOUR_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];

function cellKey(col: number, row: number): string {
  return `${col},${row}`;
}

/**
 * Find a friendly spot for a newly added character: the first entry gate if
 * it is free, then a walkable cell beside the last placed character, then the
 * first free walkable cell, and finally the grid centre on an empty map.
 */
export function findFreeStartCell(
  cells: readonly WorldTileKind[],
  gridSize: number,
  characters: readonly WorldCharacter[],
): { col: number; row: number } {
  const occupied = new Set(
    characters.map((character) => cellKey(character.col, character.row)),
  );

  const entries = findWorldCells(cells, gridSize, "entry");
  for (const entry of entries) {
    if (!occupied.has(cellKey(entry.col, entry.row))) return entry;
  }

  const anchor = characters[characters.length - 1];
  if (anchor) {
    for (const [dc, dr] of NEIGHBOUR_OFFSETS) {
      const col = anchor.col + dc;
      const row = anchor.row + dr;
      if (!isInsideWorld(gridSize, col, row)) continue;
      if (occupied.has(cellKey(col, row))) continue;
      const kind = getWorldCell(cells, gridSize, col, row);
      if (kind === "void" || kind === "wall" || kind === "house") continue;
      return { col, row };
    }
  }

  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      if (occupied.has(cellKey(col, row))) continue;
      const kind = getWorldCell(cells, gridSize, col, row);
      if (kind === "void" || kind === "wall" || kind === "house") continue;
      return { col, row };
    }
  }

  const center = Math.floor(gridSize / 2);
  return { col: center, row: center };
}

/**
 * Build a new character for the current tile map. First addition is a 3D
 * figurine in amber, the second a 2D token in teal, and so on across the
 * palette so both appearance styles show up straight away.
 */
export function createWorldCharacter(
  characters: readonly WorldCharacter[],
  cells: readonly WorldTileKind[],
  gridSize: number,
): WorldCharacter {
  const start = findFreeStartCell(cells, gridSize, characters);
  return {
    id: createCharacterId(characters),
    name: createCharacterName(characters),
    style: characters.length % 2 === 0 ? "3d" : "2d",
    color: pickNextColor(characters),
    col: start.col,
    row: start.row,
    facing: "n",
  };
}
