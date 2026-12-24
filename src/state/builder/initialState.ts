import { DEFAULT_TERRAIN_SETTINGS } from "../../terrain/settings";
import { WORLD_DEFAULT_GRID_SIZE, createEmptyWorldCells } from "../../world";
import { createHistoryDocument, createInitialHistory } from "./history";
import { DEFAULT_LAYER_ID, createDefaultLayers } from "./layers";
import type { BuilderState, WorldState } from "./types";

const WIDE_SCREEN_QUERY = "(min-width: 961px)";

export const DEFAULT_PROJECT_NAME = "Untitled terrain";
export const DEFAULT_EXTRUDE_HEIGHT = 1.5;
export const MAX_PROJECT_NAME_LENGTH = 48;

/** A clean tile world with the default grid, no tiles and no characters. */
export function createEmptyWorldState(): WorldState {
  return {
    gridSize: WORLD_DEFAULT_GRID_SIZE,
    cells: createEmptyWorldCells(WORLD_DEFAULT_GRID_SIZE),
    brush: "floor",
    characters: [],
    activeCharacterId: null,
    explore: null,
    focusToken: 0,
  };
}

/**
 * Panels start open on desktop and closed on narrow screens so the viewport
 * gets the full stage on first load. Users can toggle them from the top bar.
 */
export function createInitialBuilderState(): BuilderState {
  const isWideScreen =
    typeof window !== "undefined" && window.matchMedia(WIDE_SCREEN_QUERY).matches;

  const base: Omit<BuilderState, "history"> = {
    projectName: DEFAULT_PROJECT_NAME,
    activeTool: "select",
    viewMode: "3d",
    inspectorTab: "view",
    panels: {
      left: isWideScreen,
      right: isWideScreen,
    },
    viewport: {
      showGrid: true,
      showAxes: true,
      wireframe: false,
    },
    activeShape: "box",
    extrudeHeight: DEFAULT_EXTRUDE_HEIGHT,
    terrain: {
      enabled: true,
      // The worker effect sees "generating" on mount and posts request 0.
      status: "generating",
      settings: DEFAULT_TERRAIN_SETTINGS,
      requestId: 0,
      data: null,
      error: null,
    },
    world: createEmptyWorldState(),
    layers: createDefaultLayers(),
    activeLayerId: DEFAULT_LAYER_ID,
    selectedLayerId: null,
    objects: [],
    selectedId: null,
  };

  return {
    ...base,
    history: createInitialHistory(createHistoryDocument(base)),
  };
}
