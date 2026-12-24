import type { TerrainData, TerrainSettings } from "../../terrain/types";
import type {
  CharacterStyle,
  ExploreState,
  WorldBrush,
  WorldCell,
  WorldCharacter,
  WorldFacing,
  WorldGridSize,
  WorldPrototypeId,
  WorldTileKind,
} from "../../world";
import type {
  ObjectColor,
  PrimitiveShape,
  SceneObjectKind,
} from "../../utils/sceneCatalog";

export type {
  CharacterStyle,
  ExploreState,
  ObjectColor,
  PrimitiveShape,
  SceneObjectKind,
  WorldBrush,
  WorldCell,
  WorldCharacter,
  WorldFacing,
  WorldGridSize,
  WorldPrototypeId,
  WorldTileKind,
};

/** Tools available in the builder's left utility rail. */
export type BuilderTool =
  | "select"
  | "move"
  | "rotate"
  | "scale"
  | "plane"
  | "shape"
  | "extrude"
  | "paint";

/** Tabs shown in the right-hand Properties panel. */
export type InspectorTab =
  | "view"
  | "terrain"
  | "world"
  | "cast"
  | "object"
  | "guide";

/** Editor presentation for the tile world: 3D viewport or top-down 2D map. */
export type BuilderViewMode = "3d" | "2d";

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
   Tile world
   -------------------------------------------------------------------------- */

/**
 * Builder-owned tile map. Geometry-free plain data: the Three.js surface and
 * the 2D canvas renderer both read the dense row-major `cells` array.
 */
export interface WorldState {
  gridSize: WorldGridSize;
  /** Row-major tile kinds, length `gridSize * gridSize`. */
  cells: readonly WorldTileKind[];
  /** Palette selection used by the 3D paint tool and the 2D editor. */
  brush: WorldBrush;
  characters: WorldCharacter[];
  activeCharacterId: string | null;
  /** Live Explore-mode run; null while editing. Never written to project files. */
  explore: ExploreState | null;
  /** Bumped when the camera should reframe the tile grid; never persisted. */
  focusToken: number;
}

/** Editable character fields; positions are clamped to the grid by the reducer. */
export type CharacterPatch = Partial<
  Pick<WorldCharacter, "name" | "style" | "color" | "col" | "row" | "facing">
>;

/** Encoded tile world as stored in `.mapbuilder.json`. */
export interface ProjectWorldData {
  gridSize: WorldGridSize;
  /** One single-character tile code per cell, row-major from the north-west. */
  rows: string[];
  characters: WorldCharacter[];
  activeCharacterId: string | null;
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
 * Named group of scene objects. Layers order the outliner, share visibility
 * and lock switches and act as one transform target (bulk move/rotate/scale).
 */
export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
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
  /** Layer that groups this object, or null when ungrouped (excluded). */
  layerId: string | null;
  /** Per-element lock; blocks transforms, deletion and removal from a layer. */
  locked: boolean;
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
  world: ProjectWorldData;
  layers: Layer[];
  objects: SceneObject[];
}

/* --------------------------------------------------------------------------
   History (undo timeline + session persistence)
   -------------------------------------------------------------------------- */

/**
 * Persistent slice of the editor recorded in the undo timeline. It matches
 * `ProjectData` exactly, so a step can be embedded in a project file or saved
 * in browser storage and reopened without a second format.
 */
export type HistoryDocument = ProjectData;

/** One recorded step without its runtime-only id. */
export interface HistorySnapshotEntry {
  label: string;
  /** Epoch milliseconds of the step (or of its latest coalesced edit). */
  createdAt: number;
  document: HistoryDocument;
}

/**
 * Serializable timeline bundle: entries oldest → newest and the index of the
 * applied one. Embedded in `.mapbuilder.json` files and browser sessions.
 */
export interface HistorySnapshot {
  cursor: number;
  entries: HistorySnapshotEntry[];
}

/** One recorded step kept in reducer state. */
export interface HistoryEntry extends HistorySnapshotEntry {
  id: string;
}

export interface HistoryState {
  /** Ordered steps; `timeline[cursor]` is the state currently applied. */
  timeline: HistoryEntry[];
  cursor: number;
  /** Bumped whenever the timeline or cursor changes, so autosave reacts. */
  revision: number;
  /** True right after a browser session restored a draft with real steps. */
  restoredFromSession: boolean;
  /** When the browser session was last written, or null if it failed. */
  savedAt: number | null;
  /** Timeline revision captured by the last successful session write. */
  savedRevision: number | null;
  /** Signature of the last edit, used to merge rapid typing into one step. */
  coalesceKey: string | null;
  coalesceAt: number;
}

export interface BuilderState {
  projectName: string;
  activeTool: BuilderTool;
  /** Runtime 3D / 2D switch; never written to project files. */
  viewMode: BuilderViewMode;
  inspectorTab: InspectorTab;
  panels: PanelVisibility;
  viewport: ViewportSettings;
  /** Primitive placed by the shape tool. */
  activeShape: PrimitiveShape;
  /** Height of the next extrusion, in world units. */
  extrudeHeight: number;
  terrain: TerrainState;
  world: WorldState;
  /** Scene layers in display order. Objects reference one by `layerId`. */
  layers: Layer[];
  /** Layer that receives new objects and is highlighted in the tree. */
  activeLayerId: string | null;
  /** Layer selected as one transform target (mutually exclusive with selectedId). */
  selectedLayerId: string | null;
  objects: SceneObject[];
  selectedId: string | null;
  /** Undo timeline, coalescing bookkeeping and autosave status. */
  history: HistoryState;
}

export type BuilderAction =
  | { type: "set-tool"; tool: BuilderTool }
  | { type: "set-view-mode"; mode: BuilderViewMode }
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
  | { type: "apply-world-prototype"; prototype: WorldPrototypeId }
  | { type: "clear-world" }
  | { type: "set-world-grid-size"; gridSize: WorldGridSize }
  | { type: "set-world-brush"; brush: WorldBrush }
  | {
      type: "paint-world-cell";
      col: number;
      row: number;
      /** Optional explicit tile; defaults to the active brush's tile. */
      kind?: WorldTileKind;
      /** Shared by every cell of one drag so the stroke is a single step. */
      strokeId?: string;
    }
  | { type: "add-character" }
  | { type: "select-character"; id: string }
  | { type: "update-character"; id: string; changes: CharacterPatch }
  | { type: "remove-character"; id: string }
  | { type: "set-exploring"; enabled: boolean }
  | { type: "explore-move"; direction: WorldFacing }
  | { type: "explore-reset" }
  | { type: "explore-switch"; direction: 1 | -1 }
  | {
      type: "load-project";
      project: ProjectData;
      /** Steps embedded in the opened file; omitted for files without history. */
      history?: HistorySnapshot | null;
    }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "jump-history"; index: number }
  | { type: "clear-history" }
  | { type: "mark-session-saved"; savedAt: number | null; revision: number }
  | { type: "add-object"; object: SceneObject }
  | { type: "select-object"; id: string | null }
  | { type: "remove-object"; id: string }
  | { type: "update-object"; id: string; changes: SceneObjectPatch }
  | { type: "toggle-object-visibility"; id: string }
  | { type: "set-object-locked"; id: string; locked: boolean }
  | { type: "move-object-to-layer"; id: string; layerId: string | null }
  | { type: "select-layer"; id: string | null }
  | { type: "add-layer"; layer: Layer }
  | { type: "rename-layer"; id: string; name: string }
  | { type: "set-layer-visibility"; id: string; visible: boolean }
  | { type: "set-layer-locked"; id: string; locked: boolean }
  | { type: "remove-layer"; id: string }
  | {
      type: "transform-layer";
      layerId: string;
      translation?: Partial<SceneVector3>;
      rotation?: Partial<SceneVector3>;
      scale?: Partial<SceneVector3>;
    };
