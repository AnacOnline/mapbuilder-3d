import {
  DEFAULT_TERRAIN_SETTINGS,
  normalizeTerrainSettings,
} from "../../terrain/settings";
import {
  WORLD_GRID_SIZES,
  createEmptyWorldCells,
  getBrushTileKind,
  getWorldPrototype,
  isInsideWorld,
  parseWorldRows,
  resizeWorldCells,
  setWorldCell,
} from "../../world";
import {
  DEFAULT_EXTRUDE_HEIGHT,
  DEFAULT_PROJECT_NAME,
  MAX_PROJECT_NAME_LENGTH,
  createEmptyWorldState,
} from "./initialState";
import type { BuilderAction, BuilderState, WorldState } from "./types";

/** Clamp characters after the grid changed and keep the active id valid. */
function settleWorld(
  world: Omit<WorldState, "brush" | "focusToken"> & { focusToken?: number },
  brush: WorldState["brush"] = "floor",
): WorldState {
  const { gridSize, characters } = world;
  const inside = characters.filter((character) =>
    isInsideWorld(gridSize, character.col, character.row),
  );
  const activeCharacterId =
    world.activeCharacterId &&
    inside.some((character) => character.id === world.activeCharacterId)
      ? world.activeCharacterId
      : (inside[0]?.id ?? null);

  return {
    gridSize,
    cells: world.cells,
    brush,
    characters: inside,
    activeCharacterId,
    exploring: false,
    focusToken: world.focusToken ?? 0,
  };
}

/** Pure reducer — every workspace change goes through one of these actions. */
export function builderReducer(
  state: BuilderState,
  action: BuilderAction,
): BuilderState {
  switch (action.type) {
    case "set-tool":
      // In the 2D map, every tool except Tiles belongs to the 3D viewport, so
      // picking one jumps back to 3D with that tool ready.
      if (state.viewMode === "2d" && action.tool !== "paint") {
        return { ...state, viewMode: "3d", activeTool: action.tool };
      }
      if (state.activeTool === action.tool) return state;
      return { ...state, activeTool: action.tool };

    case "set-view-mode":
      if (state.viewMode === action.mode) return state;
      if (action.mode === "2d") {
        // The 2D map is a tile editor: painting is always the active gesture.
        return { ...state, viewMode: "2d", activeTool: "paint" };
      }
      // Back to 3D: keep the current tool (often Tiles) so painting can go on.
      return { ...state, viewMode: "3d" };

    case "rename-project": {
      const name = action.name.trim().slice(0, MAX_PROJECT_NAME_LENGTH);
      if (!name) return state;
      return { ...state, projectName: name };
    }

    case "new-project":
      // Start with a clean scene; keep panel and viewport prefs as user settings.
      return {
        ...state,
        projectName: DEFAULT_PROJECT_NAME,
        activeTool: "select",
        viewMode: "3d",
        inspectorTab: "view",
        activeShape: "box",
        extrudeHeight: DEFAULT_EXTRUDE_HEIGHT,
        // Keep the last heightfield visible until the fresh one lands so the
        // viewport never flashes empty during a reset.
        terrain: {
          ...state.terrain,
          enabled: true,
          settings: DEFAULT_TERRAIN_SETTINGS,
          status: "generating",
          requestId: state.terrain.requestId + 1,
          error: null,
        },
        world: createEmptyWorldState(),
        objects: [],
        selectedId: null,
      };

    case "set-inspector-tab":
      return { ...state, inspectorTab: action.tab };

    case "toggle-panel":
      return {
        ...state,
        panels: {
          ...state.panels,
          [action.panel]: !state.panels[action.panel],
        },
      };

    case "set-panel":
      return {
        ...state,
        panels: { ...state.panels, [action.panel]: action.open },
      };

    case "set-viewport-setting":
      return {
        ...state,
        viewport: { ...state.viewport, [action.key]: action.value },
      };

    case "set-active-shape":
      return { ...state, activeShape: action.shape };

    case "set-extrude-height":
      return {
        ...state,
        extrudeHeight: Math.min(12, Math.max(0.1, action.height)),
      };

    case "set-terrain-enabled": {
      const { terrain } = state;
      if (terrain.enabled === action.enabled) return state;

      return {
        ...state,
        terrain: action.enabled
          ? {
              ...terrain,
              enabled: true,
              status: "generating",
              requestId: terrain.requestId + 1,
              error: null,
            }
          : { ...terrain, enabled: false, status: "idle", error: null },
      };
    }

    case "update-terrain-settings": {
      const current = state.terrain.settings;
      const next = normalizeTerrainSettings({ ...current, ...action.changes });
      if (
        next.preset === current.preset &&
        next.seed === current.seed &&
        next.heightScale === current.heightScale
      ) {
        return state;
      }

      return {
        ...state,
        terrain: {
          ...state.terrain,
          settings: next,
          status: state.terrain.enabled ? "generating" : "idle",
          requestId: state.terrain.requestId + 1,
          error: null,
        },
      };
    }

    case "terrain-ready": {
      const { terrain } = state;
      // Stale-request guard: only the newest request may update the field.
      if (
        !terrain.enabled ||
        terrain.status !== "generating" ||
        terrain.requestId !== action.requestId
      ) {
        return state;
      }

      return {
        ...state,
        terrain: { ...terrain, status: "ready", data: action.data, error: null },
      };
    }

    case "terrain-error": {
      const { terrain } = state;
      if (
        !terrain.enabled ||
        terrain.status !== "generating" ||
        terrain.requestId !== action.requestId
      ) {
        return state;
      }

      return {
        ...state,
        terrain: { ...terrain, status: "error", error: action.message },
      };
    }

    case "terrain-retry": {
      const { terrain } = state;
      if (!terrain.enabled || terrain.status === "generating") return state;

      return {
        ...state,
        terrain: {
          ...terrain,
          status: "generating",
          requestId: terrain.requestId + 1,
          error: null,
        },
      };
    }

    case "apply-world-prototype": {
      const prototype = getWorldPrototype(action.prototype);
      return {
        ...state,
        // Starter layouts use a flat studio plane; the island terrain can be
        // switched back on from the Terrain tab without touching the tiles.
        terrain: { ...state.terrain, enabled: false, status: "idle", error: null },
        world: settleWorld(
          {
            gridSize: prototype.gridSize,
            cells: prototype.cells.slice(),
            characters: prototype.characters.map((character) => ({
              ...character,
            })),
            activeCharacterId: prototype.activeCharacterId,
            exploring: false,
            focusToken: state.world.focusToken + 1,
          },
          state.world.brush,
        ),
      };
    }

    case "clear-world":
      return {
        ...state,
        world: {
          ...state.world,
          cells: createEmptyWorldCells(state.world.gridSize),
          characters: [],
          activeCharacterId: null,
          exploring: false,
        },
      };

    case "set-world-grid-size": {
      const { world } = state;
      if (
        world.gridSize === action.gridSize ||
        !(WORLD_GRID_SIZES as readonly number[]).includes(action.gridSize)
      ) {
        return state;
      }

      return {
        ...state,
        world: settleWorld(
          {
            gridSize: action.gridSize,
            cells: resizeWorldCells(world.cells, world.gridSize, action.gridSize),
            characters: world.characters,
            activeCharacterId: world.activeCharacterId,
            exploring: false,
            focusToken: world.focusToken + 1,
          },
          world.brush,
        ),
      };
    }

    case "set-world-brush":
      return {
        ...state,
        world: { ...state.world, brush: action.brush },
      };

    case "paint-world-cell": {
      const { world } = state;
      const kind = action.kind ?? getBrushTileKind(world.brush);
      const cells = setWorldCell(
        world.cells,
        world.gridSize,
        action.col,
        action.row,
        kind,
      );
      if (cells === world.cells) return state;

      return { ...state, world: { ...world, cells } };
    }

    case "load-project": {
      const { project } = action;
      // Replace the draft in one step. Terrain data is not stored in project
      // files, so the worker rebuilds it from the saved settings; keeping the
      // previous field visible avoids an empty frame while that runs.
      const cells = parseWorldRows(project.world.rows, project.world.gridSize);
      return {
        ...state,
        projectName: project.projectName,
        // Loading in 2D keeps the map view (and its painting tool); loading in
        // 3D returns to the neutral Select tool.
        activeTool: state.viewMode === "2d" ? "paint" : "select",
        inspectorTab: "view",
        activeShape: project.activeShape,
        extrudeHeight: project.extrudeHeight,
        terrain: {
          ...state.terrain,
          enabled: project.terrain.enabled,
          settings: project.terrain.settings,
          status: project.terrain.enabled ? "generating" : "idle",
          requestId: state.terrain.requestId + 1,
          error: null,
        },
        world: settleWorld({
          gridSize: project.world.gridSize,
          cells,
          characters: project.world.characters.map((character) => ({
            ...character,
          })),
          activeCharacterId: project.world.activeCharacterId,
          exploring: false,
          focusToken: state.world.focusToken + 1,
        }),
        objects: project.objects,
        selectedId: null,
      };
    }

    case "add-object":
      return {
        ...state,
        objects: [...state.objects, action.object],
        selectedId: action.object.id,
        inspectorTab: "object",
      };

    case "select-object":
      return {
        ...state,
        selectedId: action.id,
        // Selecting something should surface its properties right away.
        inspectorTab: action.id ? "object" : state.inspectorTab,
      };

    case "remove-object":
      return {
        ...state,
        objects: state.objects.filter((object) => object.id !== action.id),
        selectedId:
          state.selectedId === action.id ? null : state.selectedId,
      };

    case "update-object":
      return {
        ...state,
        objects: state.objects.map((object) =>
          object.id === action.id
            ? { ...object, ...action.changes }
            : object,
        ),
      };

    case "toggle-object-visibility":
      return {
        ...state,
        objects: state.objects.map((object) =>
          object.id === action.id
            ? { ...object, visible: !object.visible }
            : object,
        ),
      };

    default:
      return state;
  }
}
