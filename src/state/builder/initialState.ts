import { DEFAULT_TERRAIN_SETTINGS } from "../../terrain/settings";
import type { BuilderState } from "./types";

const WIDE_SCREEN_QUERY = "(min-width: 961px)";

export const DEFAULT_PROJECT_NAME = "Untitled terrain";
export const DEFAULT_EXTRUDE_HEIGHT = 1.5;
export const MAX_PROJECT_NAME_LENGTH = 48;

/**
 * Panels start open on desktop and closed on narrow screens so the viewport
 * gets the full stage on first load. Users can toggle them from the top bar.
 */
export function createInitialBuilderState(): BuilderState {
  const isWideScreen =
    typeof window !== "undefined" && window.matchMedia(WIDE_SCREEN_QUERY).matches;

  return {
    projectName: DEFAULT_PROJECT_NAME,
    activeTool: "select",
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
    objects: [],
    selectedId: null,
  };
}
