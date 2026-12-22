import type { BuilderAction, BuilderState } from "./types";

/** Pure reducer — every workspace change goes through one of these actions. */
export function builderReducer(
  state: BuilderState,
  action: BuilderAction,
): BuilderState {
  switch (action.type) {
    case "set-tool":
      return { ...state, activeTool: action.tool };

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

    default:
      return state;
  }
}
