import type { TerrainData, TerrainSettings } from "../../terrain/types";
import type {
  ObjectColor,
  PrimitiveShape,
  SceneObjectKind,
} from "../../utils/sceneCatalog";

export type { ObjectColor, PrimitiveShape, SceneObjectKind };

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
export type InspectorTab = "view" | "terrain" | "object" | "guide";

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

/* --------------------------------------------------------------------------
   Terrain layer
   -------------------------------------------------------------------------- */

export type TerrainStatus = "idle" | "generating" | "ready" | "error";

/**
 * Builder-owned terrain slice. The worker result is stored as typed arrays;
 * React never mutates it, it only swaps references when a fresh field lands.
 */
export interface TerrainState {
  enabled: boolean;
  status: TerrainStatus;
  settings: TerrainSettings;
  /** Latest generation request id; replies with an older id are ignored. */
  requestId: number;
  data: TerrainData | null;
  error: string | null;
}

/* --------------------------------------------------------------------------
   Scene objects
   -------------------------------------------------------------------------- */

export interface SceneVector3 {
  x: number;
  y: number;
  z: number;
}

export interface SceneSize {
  width: number;
  height: number;
  depth: number;
}

/**
 * Plain description of one object in the scene. React state owns these
 * values; the Three.js engine reconciles its meshes from them.
 */
export interface SceneObject {
  id: string;
  name: string;
  kind: SceneObjectKind;
  color: ObjectColor;
  /** World-space centre of the object. */
  position: SceneVector3;
  /** Euler rotation in degrees (easier to read than radians in the UI). */
  rotation: SceneVector3;
  scale: SceneVector3;
  /** Base dimensions in world units before `scale` is applied. */
  size: SceneSize;
  visible: boolean;
}

export type SceneObjectPatch = Partial<
  Pick<SceneObject, "position" | "rotation" | "scale" | "size" | "color" | "visible">
>;

/** Saved project contents applied when opening a `.mapbuilder.json` file. */
export interface ProjectData {
  projectName: string;
  activeShape: PrimitiveShape;
  extrudeHeight: number;
  /** Terrain settings only; the heightfield is regenerated after loading. */
  terrain: {
    enabled: boolean;
    settings: TerrainSettings;
  };
  objects: SceneObject[];
}

export interface BuilderState {
  projectName: string;
  activeTool: BuilderTool;
  inspectorTab: InspectorTab;
  panels: PanelVisibility;
  viewport: ViewportSettings;
  /** Primitive placed by the shape tool. */
  activeShape: PrimitiveShape;
  /** Height of the next extrusion, in world units. */
  extrudeHeight: number;
  terrain: TerrainState;
  objects: SceneObject[];
  selectedId: string | null;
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
    }
  | { type: "set-active-shape"; shape: PrimitiveShape }
  | { type: "set-extrude-height"; height: number }
  | { type: "rename-project"; name: string }
  | { type: "new-project" }
  | { type: "set-terrain-enabled"; enabled: boolean }
  | {
      type: "update-terrain-settings";
      changes: Partial<TerrainSettings>;
    }
  | { type: "terrain-ready"; requestId: number; data: TerrainData }
  | { type: "terrain-error"; requestId: number; message: string }
  | { type: "terrain-retry" }
  | { type: "load-project"; project: ProjectData }
  | { type: "add-object"; object: SceneObject }
  | { type: "select-object"; id: string | null }
  | { type: "remove-object"; id: string }
  | { type: "update-object"; id: string; changes: SceneObjectPatch }
  | { type: "toggle-object-visibility"; id: string };
