import type { WorldBrush, WorldTileKind } from "./types";

/**
 * Static description of one tile kind. Kept free of React, Canvas and Three.js
 * so state, Canvas 2D, exports and the 3D layer all read from the same place.
 */
export interface WorldTileDefinition {
  id: WorldTileKind;
  /** Single character stored in `.mapbuilder.json` rows and world exports. */
  code: string;
  label: string;
  description: string;
  /** Primary top colour (2D fill, 3D top surface). */
  color: string;
  /** Darker colour for 2D outlines and 3D sides or trims. */
  edgeColor: string;
  /** Light accent used for walls of buildings, gate pads and highlights. */
  accentColor: string;
  /** Characters can step onto walkable cells (all non-void tiles can be built on). */
  walkable: boolean;
}

export const WORLD_TILE_DEFINITIONS: Record<
  WorldTileKind,
  WorldTileDefinition
> = {
  void: {
    id: "void",
    code: ".",
    label: "Void",
    description: "Empty cell — nothing is built here.",
    color: "#0c1a16",
    edgeColor: "#152a23",
    accentColor: "#0c1a16",
    walkable: false,
  },
  floor: {
    id: "floor",
    code: "f",
    label: "Floor",
    description: "Paved stone slab — walkable paths, plazas and rooms.",
    color: "#cdbb93",
    edgeColor: "#96866a",
    accentColor: "#e2d3ae",
    walkable: true,
  },
  grass: {
    id: "grass",
    code: "g",
    label: "Grass",
    description: "Low lawn tile for parks, yards and open ground.",
    color: "#6f9f6c",
    edgeColor: "#4b7555",
    accentColor: "#8ab883",
    walkable: true,
  },
  road: {
    id: "road",
    code: "r",
    label: "Road",
    description: "Dark asphalt tile for streets and lanes.",
    color: "#505e68",
    edgeColor: "#35424b",
    accentColor: "#c9b46f",
    walkable: true,
  },
  wall: {
    id: "wall",
    code: "w",
    label: "Wall",
    description: "Tall solid block — maze walls and building shells.",
    color: "#8b9b93",
    edgeColor: "#586b62",
    accentColor: "#b3c2bb",
    walkable: false,
  },
  entry: {
    id: "entry",
    code: "e",
    label: "Entry",
    description: "Walkable gate where characters enter and reset.",
    color: "#f4ac62",
    edgeColor: "#b37438",
    accentColor: "#ffe0b8",
    walkable: true,
  },
  exit: {
    id: "exit",
    code: "x",
    label: "Exit",
    description: "Walkable goal gate — lead an explorer here.",
    color: "#6fd2cb",
    edgeColor: "#3a938d",
    accentColor: "#d6fffb",
    walkable: true,
  },
  house: {
    id: "house",
    code: "h",
    label: "House",
    description: "Solid gabled house tile for neighborhoods.",
    color: "#c86d55",
    edgeColor: "#8a4737",
    accentColor: "#e0cfb0",
    walkable: false,
  },
};

export const WORLD_TILE_CODE_TO_KIND: Record<string, WorldTileKind> =
  Object.fromEntries(
    Object.values(WORLD_TILE_DEFINITIONS).map((definition) => [
      definition.code,
      definition.id,
    ]),
  );

export function getWorldTileDefinition(
  kind: WorldTileKind,
): WorldTileDefinition {
  return WORLD_TILE_DEFINITIONS[kind];
}

export function isWorldTileKind(value: unknown): value is WorldTileKind {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(WORLD_TILE_DEFINITIONS, value)
  );
}

export const ERASE_BRUSH_ID = "erase" as const;

/** Palette ordering the World tab and the 2D overlay both render. */
export const WORLD_BRUSHES: readonly WorldBrush[] = [
  "floor",
  "grass",
  "road",
  "wall",
  "entry",
  "exit",
  "house",
  ERASE_BRUSH_ID,
];

export interface WorldBrushOption {
  id: WorldBrush;
  /** Tile written when this brush is used ("erase" writes void). */
  tile: WorldTileKind;
  label: string;
  description: string;
  color: string;
  edgeColor: string;
  accentColor: string;
  /** True when the brush adds something rather than clearing it. */
  builds: boolean;
}

function toBrushOption(definition: WorldTileDefinition): WorldBrushOption {
  return {
    id: definition.id as WorldBrush,
    tile: definition.id,
    label: definition.label,
    description: definition.description,
    color: definition.color,
    edgeColor: definition.edgeColor,
    accentColor: definition.accentColor,
    builds: definition.id !== "void",
  };
}

export const WORLD_BRUSH_OPTIONS: readonly WorldBrushOption[] =
  WORLD_BRUSHES.map((brush) => {
    if (brush === ERASE_BRUSH_ID) {
      const empty = WORLD_TILE_DEFINITIONS.void;
      return {
        id: "erase",
        tile: "void",
        label: "Erase",
        description: "Remove the tile in a cell and return it to empty void.",
        color: empty.color,
        edgeColor: empty.edgeColor,
        accentColor: empty.accentColor,
        builds: false,
      };
    }

    return toBrushOption(WORLD_TILE_DEFINITIONS[brush]);
  });

export function getWorldBrushOption(brush: WorldBrush): WorldBrushOption {
  return (
    WORLD_BRUSH_OPTIONS.find((option) => option.id === brush) ??
    WORLD_BRUSH_OPTIONS[0]
  );
}

/** Tile written by a brush ("erase" clears the cell). */
export function getBrushTileKind(brush: WorldBrush): WorldTileKind {
  return getWorldBrushOption(brush).tile;
}
