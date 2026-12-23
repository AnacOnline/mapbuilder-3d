import {
  DEFAULT_TERRAIN_SETTINGS,
  normalizeTerrainSettings,
} from "../../terrain/settings";
import {
  MAX_CHARACTER_NAME_LENGTH,
  WORLD_GRID_SIZES,
  createEmptyWorldCells,
  createExploreState,
  createWorldCharacter,
  getBrushTileKind,
  getNextCharacter,
  getWorldPrototype,
  isInsideWorld,
  parseWorldRows,
  resizeWorldCells,
  setWorldCell,
  stepExplore,
} from "../../world";
import {
  DEFAULT_EXTRUDE_HEIGHT,
  DEFAULT_PROJECT_NAME,
  MAX_PROJECT_NAME_LENGTH,
  createEmptyWorldState,
} from "./initialState";
import type {
  BuilderAction,
  BuilderState,
  WorldCharacter,
  WorldState,
} from "./types";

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
    explore: null,
    focusToken: world.focusToken ?? 0,
  };
}

/** Stop an Explore run, keeping the rest of the world slice untouched. */
function stopExploring(world: WorldState): WorldState {
  return world.explore ? { ...world, explore: null } : world;
}

/** Pure reducer — every workspace change goes through one of these actions. */
export function builderReducer(
  state: BuilderState,
  action: BuilderAction,
): BuilderState {
  switch (action.type) {
    case "set-tool": {
      // Choosing a tool means "back to editing": it always ends Explore mode.
      // In the 2D map every tool except Tiles belongs to the 3D viewport, so
      // picking one jumps back to 3D with that tool ready.
      const world = stopExploring(state.world);
      if (state.viewMode === "2d" && action.tool !== "paint") {
        return {
          ...state,
          world,
          viewMode: "3d",
          activeTool: action.tool,
        };
      }
      if (state.activeTool === action.tool) {
        return world === state.world ? state : { ...state, world };
      }
      return { ...state, world, activeTool: action.tool };
    }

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
            explore: null,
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
          explore: null,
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
            explore: null,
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
      // Explore mode is read-only: the map cannot change under the explorer.
      if (world.explore) return state;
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

    case "add-character": {
      const { world } = state;
      const character = createWorldCharacter(
        world.characters,
        world.cells,
        world.gridSize,
      );
      return {
        ...state,
        world: {
          ...world,
          characters: [...world.characters, character],
          // Mid-run the controls stay with the explorer being played.
          activeCharacterId: world.explore
            ? world.activeCharacterId
            : character.id,
        },
      };
    }

    case "select-character": {
      const { world } = state;
      const character = world.characters.find(
        (candidate) => candidate.id === action.id,
      );
      if (!character) return state;
      if (
        world.activeCharacterId === character.id &&
        world.explore?.characterId !== character.id
      ) {
        return state;
      }

      // While exploring, picking someone else hands over the controls and
      // starts their run at the entry gate.
      const explore =
        world.explore && world.explore.characterId !== character.id
          ? createExploreState(world.cells, world.gridSize, character)
          : world.explore;
      return {
        ...state,
        world: {
          ...world,
          activeCharacterId: character.id,
          explore,
        },
      };
    }

    case "update-character": {
      const { world } = state;
      const existing = world.characters.find(
        (character) => character.id === action.id,
      );
      if (!existing) return state;

      const next: WorldCharacter = { ...existing, ...action.changes };
      next.name = next.name.slice(0, MAX_CHARACTER_NAME_LENGTH);
      if (!isInsideWorld(world.gridSize, next.col, next.row)) {
        next.col = existing.col;
        next.row = existing.row;
      }
      const unchanged =
        next.name === existing.name &&
        next.style === existing.style &&
        next.color === existing.color &&
        next.col === existing.col &&
        next.row === existing.row &&
        next.facing === existing.facing;
      if (unchanged) return state;

      return {
        ...state,
        world: {
          ...world,
          characters: world.characters.map((character) =>
            character.id === action.id ? next : character,
          ),
        },
      };
    }

    case "remove-character": {
      const { world } = state;
      const remaining = world.characters.filter(
        (character) => character.id !== action.id,
      );
      if (remaining.length === world.characters.length) return state;

      let activeCharacterId = world.activeCharacterId;
      if (
        activeCharacterId === action.id ||
        !remaining.some((character) => character.id === activeCharacterId)
      ) {
        activeCharacterId = remaining[0]?.id ?? null;
      }

      let explore = world.explore;
      if (explore?.characterId === action.id) {
        const successor =
          remaining.find((character) => character.id === activeCharacterId) ??
          remaining[0] ??
          null;
        if (successor) {
          activeCharacterId = successor.id;
          explore = createExploreState(world.cells, world.gridSize, successor);
        } else {
          explore = null;
        }
      }

      return {
        ...state,
        world: {
          ...world,
          characters: remaining,
          activeCharacterId,
          explore,
        },
      };
    }

    case "set-exploring": {
      const { world } = state;
      if (!action.enabled) {
        if (!world.explore) return state;
        return { ...state, world: { ...world, explore: null } };
      }
      if (world.explore) return state;

      const character =
        world.characters.find(
          (candidate) => candidate.id === world.activeCharacterId,
        ) ?? world.characters[0];
      if (!character) return state;

      return {
        ...state,
        world: {
          ...world,
          activeCharacterId: character.id,
          explore: createExploreState(world.cells, world.gridSize, character),
        },
      };
    }

    case "explore-move": {
      const { world } = state;
      if (!world.explore) return state;
      const explore = stepExplore(
        world.explore,
        world.cells,
        world.gridSize,
        action.direction,
      );
      if (explore === world.explore) return state;
      return { ...state, world: { ...world, explore } };
    }

    case "explore-reset": {
      const { world } = state;
      if (!world.explore) return state;
      const character = world.characters.find(
        (candidate) => candidate.id === world.explore?.characterId,
      );
      if (!character) return state;
      return {
        ...state,
        world: {
          ...world,
          explore: createExploreState(world.cells, world.gridSize, character),
        },
      };
    }

    case "explore-switch": {
      const { world } = state;
      if (!world.explore || world.characters.length < 2) return state;
      const next = getNextCharacter(
        world.characters,
        world.explore.characterId,
        action.direction,
      );
      if (!next) return state;
      return {
        ...state,
        world: {
          ...world,
          activeCharacterId: next.id,
          explore: createExploreState(world.cells, world.gridSize, next),
        },
      };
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
          explore: null,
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
