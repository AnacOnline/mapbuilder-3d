import { WORLD_DEFAULT_GRID_SIZE } from "./types";
import type {
  WorldCharacter,
  WorldGridSize,
  WorldPrototypeId,
  WorldTileKind,
} from "./types";

/**
 * Ready-made starting points for the tile world. Each prototype fills a 24×24
 * grid and may pre-place characters; applying one never touches scene objects
 * and hides the terrain layer so the flat tile canvas is unobstructed.
 */
export interface WorldPrototype {
  id: WorldPrototypeId;
  label: string;
  /** Short card line describing the scale and contents. */
  meta: string;
  description: string;
  gridSize: WorldGridSize;
  cells: readonly WorldTileKind[];
  characters: readonly WorldCharacter[];
  activeCharacterId: string | null;
}

const PROTOTYPE_GRID_SIZE = WORLD_DEFAULT_GRID_SIZE;

function createBlankCells(gridSize: number): WorldTileKind[] {
  return new Array<WorldTileKind>(gridSize * gridSize).fill("void");
}

/* --------------------------------------------------------------------------
   Maze — deterministic depth-first carve on a 24×24 grid
   -------------------------------------------------------------------------- */

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function buildMazeCells(gridSize: number): WorldTileKind[] {
  // Start with solid wall everywhere; carving opens corridor cells and links.
  const cells = new Array<WorldTileKind>(gridSize * gridSize).fill("wall");
  const random = createSeededRandom(0x5eed3d);
  const at = (col: number, row: number) => row * gridSize + col;
  const visited = new Set<number>();
  const stack: Array<[number, number]> = [[1, 1]];

  const carve = (col: number, row: number) => {
    cells[at(col, row)] = "floor";
    visited.add(at(col, row));
  };
  carve(1, 1);

  const steps: ReadonlyArray<readonly [number, number]> = [
    [0, -2],
    [2, 0],
    [0, 2],
    [-2, 0],
  ];

  while (stack.length > 0) {
    const [col, row] = stack[stack.length - 1];
    const order = [...steps];

    // Fisher–Yates with the seeded generator keeps mazes varied but repeatable.
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }

    const next = order.find(([dc, dr]) => {
      const nc = col + dc;
      const nr = row + dr;
      return (
        nc >= 1 &&
        nr >= 1 &&
        nc < gridSize - 2 &&
        nr < gridSize - 2 &&
        !visited.has(at(nc, nr))
      );
    });

    if (!next) {
      stack.pop();
      continue;
    }

    const [dc, dr] = next;
    cells[at(col + dc / 2, row + dr / 2)] = "floor";
    carve(col + dc, row + dr);
    stack.push([col + dc, row + dr]);
  }

  // Align the entry and exit with the carved node column (col 11) so both
  // gates lead straight into the maze.
  const gateCol = 11;
  const southRow = gridSize - 1;
  cells[at(gateCol, southRow - 1)] = "floor";
  cells[at(gateCol, southRow)] = "entry";
  cells[at(gateCol, 0)] = "exit";

  return cells;
}

/* --------------------------------------------------------------------------
   Neighborhood — roads, sidewalks, 32 houses and two explorers
   -------------------------------------------------------------------------- */

function buildNeighborhoodCells(gridSize: number): WorldTileKind[] {
  const cells = new Array<WorldTileKind>(gridSize * gridSize).fill("grass");
  const paint = (col: number, row: number, kind: WorldTileKind) => {
    if (col < 0 || row < 0 || col >= gridSize || row >= gridSize) return;
    cells[row * gridSize + col] = kind;
  };

  // Two-tile-wide crossing streets at rows and columns 11–12.
  for (const street of [11, 12]) {
    for (let col = 0; col < gridSize; col++) paint(col, street, "road");
    for (let row = 0; row < gridSize; row++) paint(street, row, "road");
  }

  // Four 11×11 blocks; one-tile sidewalks line every road-facing edge.
  for (let col = 0; col <= 10; col++) {
    paint(col, 10, "floor");
    paint(col, 13, "floor");
  }
  for (let col = 13; col < gridSize; col++) {
    paint(col, 10, "floor");
    paint(col, 13, "floor");
  }
  for (let row = 0; row <= 10; row++) {
    paint(10, row, "floor");
    paint(13, row, "floor");
  }
  for (let row = 13; row < gridSize; row++) {
    paint(10, row, "floor");
    paint(13, row, "floor");
  }

  // Houses sit in neat rows inside each block with a grass gap between them.
  const houseRows = [4, 7, 16, 19];
  const leftHouseCols = [2, 4, 6, 8];
  const rightHouseCols = [15, 17, 19, 21];
  for (const row of houseRows) {
    for (const col of leftHouseCols) paint(col, row, "house");
    for (const col of rightHouseCols) paint(col, row, "house");
  }

  // Gates at both ends of the main street; two explorers wait on the south road.
  paint(11, gridSize - 1, "entry");
  paint(12, 0, "exit");
  return cells;
}

/* --------------------------------------------------------------------------
   Prototype catalogue
   -------------------------------------------------------------------------- */

function createPrototypes(): Record<WorldPrototypeId, WorldPrototype> {
  return {
    blank: {
      id: "blank",
      label: "Empty grid",
      meta: `${PROTOTYPE_GRID_SIZE} × ${PROTOTYPE_GRID_SIZE} · No tiles`,
      description:
        "A clean flat grid. Start from zero with any brush — walls, floors, gates or houses.",
      gridSize: PROTOTYPE_GRID_SIZE,
      cells: createBlankCells(PROTOTYPE_GRID_SIZE),
      characters: [],
      activeCharacterId: null,
    },
    maze: {
      id: "maze",
      label: "Maze",
      meta: `${PROTOTYPE_GRID_SIZE} × ${PROTOTYPE_GRID_SIZE} · Walls & gates`,
      description:
        "A walled labyrinth with carved corridors, a south entry, a north exit and one 3D explorer.",
      gridSize: PROTOTYPE_GRID_SIZE,
      cells: buildMazeCells(PROTOTYPE_GRID_SIZE),
      characters: [
        {
          id: "char-maze-scout",
          name: "Scout",
          style: "3d",
          color: "amber",
          col: 11,
          row: 23,
          facing: "n",
        },
      ],
      activeCharacterId: "char-maze-scout",
    },
    neighborhood: {
      id: "neighborhood",
      label: "Neighborhood",
      meta: `${PROTOTYPE_GRID_SIZE} × ${PROTOTYPE_GRID_SIZE} · 32 houses`,
      description:
        "Lawns, sidewalks, a crossing street, rows of gabled houses and two explorers — one 3D, one 2D.",
      gridSize: PROTOTYPE_GRID_SIZE,
      cells: buildNeighborhoodCells(PROTOTYPE_GRID_SIZE),
      characters: [
        {
          id: "char-hood-mia",
          name: "Mia",
          style: "3d",
          color: "amber",
          col: 11,
          row: 22,
          facing: "n",
        },
        {
          id: "char-hood-leo",
          name: "Leo",
          style: "2d",
          color: "teal",
          col: 12,
          row: 22,
          facing: "n",
        },
      ],
      activeCharacterId: "char-hood-mia",
    },
  };
}

const PROTOTYPES = createPrototypes();

export const WORLD_PROTOTYPES: readonly WorldPrototype[] = [
  PROTOTYPES.blank,
  PROTOTYPES.maze,
  PROTOTYPES.neighborhood,
];

export function getWorldPrototype(id: WorldPrototypeId): WorldPrototype {
  return PROTOTYPES[id] ?? PROTOTYPES.blank;
}
