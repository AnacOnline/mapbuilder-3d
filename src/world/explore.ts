import {
  findWorldCells,
  getWorldCell,
  isWalkableWorldCell,
} from "./grid";
import type {
  WorldCell,
  WorldCharacter,
  WorldFacing,
  WorldTileKind,
} from "./types";

/**
 * Live position of the character controlled in Explore mode. It is runtime
 * state only: the authored start cells in `world.characters` stay untouched,
 * so leaving Explore mode returns every explorer to where they were placed.
 */
export interface ExploreState {
  characterId: string;
  col: number;
  row: number;
  facing: WorldFacing;
  /** Steps taken since the run started or was reset. */
  steps: number;
  /** True while the explorer stands on an exit tile. */
  reachedExit: boolean;
}

/** Grid delta for each facing; north is row - 1, east is col + 1. */
export const FACING_DELTAS: Record<WorldFacing, { dc: number; dr: number }> = {
  n: { dc: 0, dr: -1 },
  e: { dc: 1, dr: 0 },
  s: { dc: 0, dr: 1 },
  w: { dc: -1, dr: 0 },
};

/** First entry gate on the map in row-major order, or null when there is none. */
export function findEntryCell(
  cells: readonly WorldTileKind[],
  gridSize: number,
): WorldCell | null {
  return findWorldCells(cells, gridSize, "entry")[0] ?? null;
}

/**
 * Where an explorer starts (and resets to): the first entry gate when the map
 * has one, otherwise the character's authored start cell.
 */
export function getExploreStartCell(
  cells: readonly WorldTileKind[],
  gridSize: number,
  character: WorldCharacter,
): WorldCell {
  return (
    findEntryCell(cells, gridSize) ?? {
      col: character.col,
      row: character.row,
    }
  );
}

/** Fresh Explore run for one character, starting at the entry gate. */
export function createExploreState(
  cells: readonly WorldTileKind[],
  gridSize: number,
  character: WorldCharacter,
): ExploreState {
  const start = getExploreStartCell(cells, gridSize, character);
  return {
    characterId: character.id,
    col: start.col,
    row: start.row,
    facing: character.facing,
    steps: 0,
    reachedExit:
      getWorldCell(cells, gridSize, start.col, start.row) === "exit",
  };
}

/**
 * One tile step for the explorer. Walls, houses, void cells and the edge of
 * the grid block movement, but the explorer still turns to face that way so
 * steering against a wall feels responsive. Returns the same object when
 * nothing changed so the reducer can skip re-renders.
 */
export function stepExplore(
  state: ExploreState,
  cells: readonly WorldTileKind[],
  gridSize: number,
  direction: WorldFacing,
): ExploreState {
  const delta = FACING_DELTAS[direction];
  const col = state.col + delta.dc;
  const row = state.row + delta.dr;

  if (!isWalkableWorldCell(cells, gridSize, col, row)) {
    if (state.facing === direction) return state;
    return { ...state, facing: direction };
  }

  return {
    ...state,
    col,
    row,
    facing: direction,
    steps: state.steps + 1,
    reachedExit: getWorldCell(cells, gridSize, col, row) === "exit",
  };
}

/**
 * Characters as both renderers should draw them: while exploring, the active
 * explorer is shown at the live Explore position instead of the authored one.
 * Returns the original array when nothing moved.
 */
export function getExploreCharacters(
  characters: readonly WorldCharacter[],
  explore: ExploreState | null,
): readonly WorldCharacter[] {
  if (!explore) return characters;

  let changed = false;
  const next = characters.map((character) => {
    if (character.id !== explore.characterId) return character;
    if (
      character.col === explore.col &&
      character.row === explore.row &&
      character.facing === explore.facing
    ) {
      return character;
    }
    changed = true;
    return {
      ...character,
      col: explore.col,
      row: explore.row,
      facing: explore.facing,
    };
  });

  return changed ? next : characters;
}
