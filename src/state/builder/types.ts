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
  | { type: "add-object"; object: SceneObject }
  | { type: "select-object"; id: string | null }
  | { type: "remove-object"; id: string }
  | { type: "update-object"; id: string; changes: SceneObjectPatch }
  | { type: "toggle-object-visibility"; id: string };
