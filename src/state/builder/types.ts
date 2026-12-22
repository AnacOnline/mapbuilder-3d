/** Tools available in the builder's left utility rail. */
export type BuilderTool =
  | "select"
  | "move"
  | "rotate"
  | "scale"
  | "plane"
  | "shape"
  | "extrude";

/** Tabs shown in the right-hand Properties panel. */
export type InspectorTab = "object" | "view" | "guide";

/** Toggleable display options for the 3D viewport. */
export interface ViewportSettings {
  showGrid: boolean;
  showAxes: boolean;
  wireframe: boolean;
}

export interface PanelVisibility {
  left: boolean;
  right: boolean;
}

export interface BuilderState {
  projectName: string;
  activeTool: BuilderTool;
  inspectorTab: InspectorTab;
  panels: PanelVisibility;
  viewport: ViewportSettings;
}

export type BuilderAction =
  | { type: "set-tool"; tool: BuilderTool }
  | { type: "set-inspector-tab"; tab: InspectorTab }
  | { type: "toggle-panel"; panel: keyof PanelVisibility }
  | { type: "set-panel"; panel: keyof PanelVisibility; open: boolean }
  | {
      type: "set-viewport-setting";
      key: keyof ViewportSettings;
      value: boolean;
    };
