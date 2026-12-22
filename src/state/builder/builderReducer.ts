import {
  DEFAULT_TERRAIN_SETTINGS,
  normalizeTerrainSettings,
} from "../../terrain/settings";
import {
  DEFAULT_EXTRUDE_HEIGHT,
  DEFAULT_PROJECT_NAME,
  MAX_PROJECT_NAME_LENGTH,
} from "./initialState";
import type { BuilderAction, BuilderState } from "./types";

/** Pure reducer — every workspace change goes through one of these actions. */
export function builderReducer(
  state: BuilderState,
  action: BuilderAction,
): BuilderState {
  switch (action.type) {
    case "set-tool":
      return { ...state, activeTool: action.tool };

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

    case "load-project": {
      const { project } = action;
      // Replace the draft in one step. Terrain data is not stored in project
      // files, so the worker rebuilds it from the saved settings; keeping the
      // previous field visible avoids an empty frame while that runs.
      return {
        ...state,
        projectName: project.projectName,
        activeTool: "select",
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
