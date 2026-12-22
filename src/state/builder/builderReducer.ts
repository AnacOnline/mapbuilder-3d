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
