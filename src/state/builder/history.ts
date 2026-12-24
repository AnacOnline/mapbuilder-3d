import {
  encodeWorldRows,
  getCharacterDisplayName,
  getWorldBrushOption,
  getWorldPrototype,
  isInsideWorld,
  parseWorldRows,
} from "../../world";
import type { WorldCharacter, WorldTileKind } from "../../world";
import type { TerrainSettings } from "../../terrain/types";
import { OBJECT_KIND_LABELS } from "../../utils/sceneCatalog";
import { findLayer, getLayerDisplayName } from "./layers";
import type {
  BuilderAction,
  BuilderState,
  CharacterPatch,
  HistoryDocument,
  HistoryEntry,
  HistorySnapshot,
  HistorySnapshotEntry,
  HistoryState,
  Layer,
  ProjectWorldData,
  SceneObject,
  SceneObjectPatch,
  SceneSize,
  SceneVector3,
  TerrainState,
  WorldState,
} from "./types";

/**
 * Pure undo-timeline helpers. Nothing here touches React, the DOM or the
 * project-file parser: the reducer wrapper, the session store and the file
 * serializer all share these functions so every surface agrees on what a
 * history step is and how snapshots are trimmed.
 */

/** Oldest steps are dropped once the timeline grows past this length. */
export const MAX_HISTORY_ENTRIES = 40;
/** Recent steps embedded in exported `.mapbuilder.json` files. */
export const MAX_EMBEDDED_HISTORY_ENTRIES = 12;
/** Rapid edits with the same coalesce key merge inside this window. */
export const HISTORY_COALESCE_WINDOW_MS = 800;

export const INITIAL_HISTORY_LABEL = "Session start";
export const NEW_PROJECT_HISTORY_LABEL = "New project";
export const OPENED_PROJECT_HISTORY_LABEL = "Opened project";
export const CLEARED_HISTORY_LABEL = "History cleared";

/** The persistent slice of builder state that a history document captures. */
export type HistorySource = Pick<
  BuilderState,
  | "projectName"
  | "activeShape"
  | "extrudeHeight"
  | "terrain"
  | "world"
  | "layers"
  | "objects"
>;

/* --------------------------------------------------------------------------
   Snapshot extraction
   -------------------------------------------------------------------------- */

function cloneLayer(layer: Layer): Layer {
  return { ...layer };
}

function cloneObject(object: SceneObject): SceneObject {
  return {
    ...object,
    position: { ...object.position },
    rotation: { ...object.rotation },
    scale: { ...object.scale },
    size: { ...object.size },
  };
}

function cloneCharacter(character: WorldCharacter): WorldCharacter {
  return { ...character };
}

/**
 * Capture the persistent slice of `source` in the exact shape stored in
 * `.mapbuilder.json` files. Runtime state (selection, tool, camera, explore
 * run, terrain heightfield, brush, view prefs) is deliberately left out.
 */
export function createHistoryDocument(source: HistorySource): HistoryDocument {
  return {
    projectName: source.projectName,
    activeShape: source.activeShape,
    extrudeHeight: source.extrudeHeight,
    terrain: {
      enabled: source.terrain.enabled,
      settings: { ...source.terrain.settings },
    },
    world: {
      gridSize: source.world.gridSize,
      rows: encodeWorldRows(source.world.cells, source.world.gridSize),
      characters: source.world.characters.map(cloneCharacter),
      activeCharacterId: source.world.activeCharacterId,
    },
    layers: source.layers.map(cloneLayer),
    objects: source.objects.map(cloneObject),
  };
}

/* --------------------------------------------------------------------------
   Structural comparison
   -------------------------------------------------------------------------- */

function sameVector3(a: SceneVector3, b: SceneVector3): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z;
}

function sameSize(a: SceneSize, b: SceneSize): boolean {
  return a.width === b.width && a.height === b.height && a.depth === b.depth;
}

function sameTerrainSettings(a: TerrainSettings, b: TerrainSettings): boolean {
  return (
    a.preset === b.preset &&
    a.seed === b.seed &&
    a.heightScale === b.heightScale
  );
}

function sameLayer(a: Layer, b: Layer): boolean {
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.visible === b.visible &&
    a.locked === b.locked
  );
}

function sameLayers(a: readonly Layer[], b: readonly Layer[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index++) {
    if (!sameLayer(a[index], b[index])) return false;
  }
  return true;
}

function sameObject(a: SceneObject, b: SceneObject): boolean {
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.kind === b.kind &&
    a.color === b.color &&
    a.layerId === b.layerId &&
    a.locked === b.locked &&
    a.visible === b.visible &&
    sameVector3(a.position, b.position) &&
    sameVector3(a.rotation, b.rotation) &&
    sameVector3(a.scale, b.scale) &&
    sameSize(a.size, b.size)
  );
}

function sameObjects(
  a: readonly SceneObject[],
  b: readonly SceneObject[],
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index++) {
    if (!sameObject(a[index], b[index])) return false;
  }
  return true;
}

function sameCharacter(a: WorldCharacter, b: WorldCharacter): boolean {
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.style === b.style &&
    a.color === b.color &&
    a.col === b.col &&
    a.row === b.row &&
    a.facing === b.facing
  );
}

function sameCharacters(
  a: readonly WorldCharacter[],
  b: readonly WorldCharacter[],
): boolean {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index++) {
    if (!sameCharacter(a[index], b[index])) return false;
  }
  return true;
}

/** True when both documents describe exactly the same editor state. */
export function historyDocumentsEqual(
  a: HistoryDocument,
  b: HistoryDocument,
): boolean {
  if (a === b) return true;
  if (
    a.projectName !== b.projectName ||
    a.activeShape !== b.activeShape ||
    a.extrudeHeight !== b.extrudeHeight
  ) {
    return false;
  }
  if (
    a.terrain.enabled !== b.terrain.enabled ||
    !sameTerrainSettings(a.terrain.settings, b.terrain.settings)
  ) {
    return false;
  }

  const worldA = a.world;
  const worldB = b.world;
  if (
    worldA.gridSize !== worldB.gridSize ||
    worldA.activeCharacterId !== worldB.activeCharacterId ||
    worldA.rows.length !== worldB.rows.length
  ) {
    return false;
  }
  for (let row = 0; row < worldA.rows.length; row++) {
    if (worldA.rows[row] !== worldB.rows[row]) return false;
  }
  if (!sameCharacters(worldA.characters, worldB.characters)) return false;

  return sameLayers(a.layers, b.layers) && sameObjects(a.objects, b.objects);
}

/* --------------------------------------------------------------------------
   Entry and timeline construction
   -------------------------------------------------------------------------- */

function createHistoryEntryId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `hist-${crypto.randomUUID()}`;
  }
  return `hist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createHistoryEntry(
  label: string,
  document: HistoryDocument,
  createdAt: number,
): HistoryEntry {
  return { id: createHistoryEntryId(), label, createdAt, document };
}

/** Timeline with a single base entry for a fresh workspace or session. */
export function createInitialHistory(
  document: HistoryDocument,
  label: string = INITIAL_HISTORY_LABEL,
  now: number = Date.now(),
): HistoryState {
  return {
    timeline: [createHistoryEntry(label, document, now)],
    cursor: 0,
    revision: 0,
    restoredFromSession: false,
    savedAt: null,
    savedRevision: null,
    coalesceKey: null,
    coalesceAt: 0,
  };
}

/**
 * Timeline reset used when the whole draft is replaced (new project, project
 * opened without embedded steps, or history cleared).
 */
export function createResetHistory(
  label: string,
  document: HistoryDocument,
  revision: number,
  now: number = Date.now(),
): HistoryState {
  return {
    timeline: [createHistoryEntry(label, document, now)],
    cursor: 0,
    revision,
    restoredFromSession: false,
    savedAt: null,
    savedRevision: null,
    coalesceKey: null,
    coalesceAt: 0,
  };
}

/** Turn a serialized snapshot into timeline entries with fresh ids. */
export function createTimelineFromSnapshot(
  snapshot: HistorySnapshot,
): HistoryEntry[] {
  return snapshot.entries.map((entry) => ({
    id: createHistoryEntryId(),
    label: entry.label,
    createdAt: entry.createdAt,
    document: entry.document,
  }));
}

/**
 * Adopt the steps embedded in an opened project file. The active cursor entry
 * is pinned to the freshly parsed document so state and timeline always agree.
 */
export function createHistoryFromLoadedSnapshot(
  snapshot: HistorySnapshot,
  document: HistoryDocument,
  revision: number,
): HistoryState {
  const timeline = createTimelineFromSnapshot(snapshot);
  if (timeline.length === 0) {
    return createResetHistory(
      OPENED_PROJECT_HISTORY_LABEL,
      document,
      revision,
    );
  }
  const cursor = Math.min(
    Math.max(0, Math.trunc(snapshot.cursor)),
    timeline.length - 1,
  );
  timeline[cursor] = { ...timeline[cursor], document };
  return {
    timeline,
    cursor,
    revision,
    restoredFromSession: false,
    savedAt: null,
    savedRevision: null,
    coalesceKey: null,
    coalesceAt: 0,
  };
}

export interface RecordHistoryStepInput {
  label: string;
  document: HistoryDocument;
  /** Consecutive edits sharing this non-null key merge inside the window. */
  coalesceKey?: string | null;
  now?: number;
}

/**
 * Append (or coalesce into) the newest step. The redo future is discarded as
 * soon as a new edit lands after stepping back, and the oldest steps are
 * dropped past `MAX_HISTORY_ENTRIES`.
 */
export function recordHistoryStep(
  history: HistoryState,
  input: RecordHistoryStepInput,
): HistoryState {
  const now = input.now ?? Date.now();
  const key = input.coalesceKey ?? null;
  const canCoalesce =
    key !== null &&
    key === history.coalesceKey &&
    now - history.coalesceAt <= HISTORY_COALESCE_WINDOW_MS &&
    history.cursor > 0 &&
    history.cursor === history.timeline.length - 1;

  if (canCoalesce) {
    const timeline = history.timeline.slice();
    timeline[history.cursor] = {
      ...timeline[history.cursor],
      label: input.label,
      createdAt: now,
      document: input.document,
    };
    return {
      ...history,
      timeline,
      revision: history.revision + 1,
      coalesceKey: key,
      coalesceAt: now,
      restoredFromSession: false,
    };
  }

  const timeline = history.timeline.slice(0, history.cursor + 1);
  timeline.push(createHistoryEntry(input.label, input.document, now));
  if (timeline.length > MAX_HISTORY_ENTRIES) {
    timeline.splice(0, timeline.length - MAX_HISTORY_ENTRIES);
  }
  return {
    ...history,
    timeline,
    cursor: timeline.length - 1,
    revision: history.revision + 1,
    coalesceKey: key,
    coalesceAt: key === null ? 0 : now,
    restoredFromSession: false,
  };
}

/**
 * Fold a document change into the current step without recording a new one
 * (selecting a character or switching explorers is a draft-field update, not
 * an edit worth an undo stop).
 */
export function absorbHistoryDocument(
  history: HistoryState,
  document: HistoryDocument,
): HistoryState {
  const current = history.timeline[history.cursor];
  if (!current) return history;
  const timeline = history.timeline.slice();
  timeline[history.cursor] = { ...current, document };
  return {
    ...history,
    timeline,
    revision: history.revision + 1,
    restoredFromSession: false,
  };
}

/* --------------------------------------------------------------------------
   Applying a document to live state
   -------------------------------------------------------------------------- */

function sameWorldContent(
  world: WorldState,
  cells: readonly WorldTileKind[],
  documentWorld: ProjectWorldData,
): boolean {
  if (world.gridSize !== documentWorld.gridSize) return false;
  if (world.activeCharacterId !== documentWorld.activeCharacterId) return false;
  if (world.cells.length !== cells.length) return false;
  for (let index = 0; index < cells.length; index++) {
    if (world.cells[index] !== cells[index]) return false;
  }
  return sameCharacters(world.characters, documentWorld.characters);
}

/**
 * Merge a history document into live state for undo / redo / jump / restore.
 *
 * Runtime-only slices (tool, view mode, panels, camera focus token, brush,
 * live Explore run) are kept whenever their inputs did not change. When the
 * terrain document changed, a fresh worker request is scheduled so the
 * heightfield is rebuilt from the restored settings. When the tile world
 * changed, an Explore run stops and the camera reframes only if the grid size
 * changed. Selections that point at removed objects/layers are cleared.
 */
export function applyHistoryDocument(
  state: BuilderState,
  document: HistoryDocument,
): BuilderState {
  let cells: WorldTileKind[];
  try {
    cells = parseWorldRows(document.world.rows, document.world.gridSize);
  } catch {
    // Documents are validated before they enter the timeline; a corrupt one
    // must never crash the editor, so leave the live state untouched.
    return state;
  }

  const currentTerrain = state.terrain;
  const terrainChanged =
    currentTerrain.enabled !== document.terrain.enabled ||
    !sameTerrainSettings(currentTerrain.settings, document.terrain.settings);
  const terrain: TerrainState = terrainChanged
    ? {
        ...currentTerrain,
        enabled: document.terrain.enabled,
        settings: { ...document.terrain.settings },
        status: document.terrain.enabled ? "generating" : "idle",
        requestId: currentTerrain.requestId + 1,
        error: null,
      }
    : currentTerrain;

  let world: WorldState;
  if (sameWorldContent(state.world, cells, document.world)) {
    // Keep the live world slice (explore run, focus token, brush untouched).
    world = state.world;
  } else {
    const gridChanged = state.world.gridSize !== document.world.gridSize;
    const characters = document.world.characters
      .filter((character) =>
        isInsideWorld(document.world.gridSize, character.col, character.row),
      )
      .map(cloneCharacter);
    const activeCharacterId =
      document.world.activeCharacterId !== null &&
      characters.some(
        (character) => character.id === document.world.activeCharacterId,
      )
        ? document.world.activeCharacterId
        : (characters[0]?.id ?? null);
    world = {
      gridSize: document.world.gridSize,
      cells,
      brush: state.world.brush,
      characters,
      activeCharacterId,
      explore: null,
      focusToken: gridChanged
        ? state.world.focusToken + 1
        : state.world.focusToken,
    };
  }

  const layers = sameLayers(state.layers, document.layers)
    ? state.layers
    : document.layers;
  const objects = sameObjects(state.objects, document.objects)
    ? state.objects
    : document.objects;

  const selectedId =
    state.selectedId !== null &&
    objects.some((object) => object.id === state.selectedId)
      ? state.selectedId
      : null;
  const selectedLayerId =
    selectedId === null &&
    state.selectedLayerId !== null &&
    layers.some((layer) => layer.id === state.selectedLayerId)
      ? state.selectedLayerId
      : null;
  const activeLayerId =
    state.activeLayerId !== null &&
    layers.some((layer) => layer.id === state.activeLayerId)
      ? state.activeLayerId
      : (layers[0]?.id ?? null);

  return {
    ...state,
    projectName: document.projectName,
    activeShape: document.activeShape,
    extrudeHeight: document.extrudeHeight,
    terrain,
    world,
    layers,
    objects,
    activeLayerId,
    selectedId,
    selectedLayerId,
  };
}

/* --------------------------------------------------------------------------
   Serialized snapshots (session storage + embedded file history)
   -------------------------------------------------------------------------- */

function toSnapshotEntry(entry: HistoryEntry): HistorySnapshotEntry {
  return {
    label: entry.label,
    createdAt: entry.createdAt,
    document: entry.document,
  };
}

/** Full timeline + cursor as stored in the browser session. */
export function createSessionHistorySnapshot(
  history: HistoryState,
): HistorySnapshot {
  return {
    cursor: history.cursor,
    entries: history.timeline.map(toSnapshotEntry),
  };
}

/**
 * Recent steps ending at the current cursor, embedded in exported project
 * files. Returns null when there is nothing to undo, keeping fresh files lean.
 */
export function createEmbeddedHistorySnapshot(
  history: HistoryState,
  limit: number = MAX_EMBEDDED_HISTORY_ENTRIES,
): HistorySnapshot | null {
  if (history.cursor <= 0) return null;
  const end = history.cursor + 1;
  const start = Math.max(0, end - Math.max(2, limit));
  const entries = history.timeline.slice(start, end).map(toSnapshotEntry);
  return { cursor: entries.length - 1, entries };
}

/* --------------------------------------------------------------------------
   Labels and coalescing keys
   -------------------------------------------------------------------------- */

function quote(name: string): string {
  return `“${name}”`;
}

function findObject(state: BuilderState, id: string): SceneObject | null {
  return state.objects.find((object) => object.id === id) ?? null;
}

function patchKeys(changes: SceneObjectPatch | CharacterPatch): string[] {
  return Object.keys(changes)
    .filter(
      (key) => (changes as Record<string, unknown>)[key] !== undefined,
    )
    .sort();
}

/** Actions that only move the active-character pointer, not real edits. */
const ABSORBED_HISTORY_ACTIONS: ReadonlySet<BuilderAction["type"]> =
  new Set<BuilderAction["type"]>([
    "select-character",
    "set-exploring",
    "explore-switch",
  ]);

export function isAbsorbedHistoryAction(action: BuilderAction): boolean {
  return ABSORBED_HISTORY_ACTIONS.has(action.type);
}

/**
 * Key used to merge rapid consecutive edits (typing a name, dragging out a
 * paint stroke) into a single history step. Null means every action is its own
 * step.
 */
export function getHistoryCoalesceKey(action: BuilderAction): string | null {
  switch (action.type) {
    case "paint-world-cell":
      return action.strokeId ? `paint:${action.strokeId}` : null;
    case "update-object":
      return `object:${action.id}:${patchKeys(action.changes).join(",")}`;
    case "update-character":
      return `character:${action.id}:${patchKeys(action.changes).join(",")}`;
    case "rename-project":
      return "rename-project";
    case "rename-layer":
      return `rename-layer:${action.id}`;
    case "update-terrain-settings":
      return `terrain-settings:${Object.keys(action.changes).sort().join(",")}`;
    case "set-extrude-height":
      return "extrude-height";
    default:
      return null;
  }
}

/** Human-readable step name shown in the History drawer and Undo tooltips. */
export function describeHistoryAction(
  action: BuilderAction,
  before: BuilderState,
  after: BuilderState,
): string {
  switch (action.type) {
    case "rename-project":
      return "Renamed project";
    case "set-active-shape":
      return `Switched shape to ${OBJECT_KIND_LABELS[action.shape]}`;
    case "set-extrude-height":
      return "Changed extrusion height";
    case "set-terrain-enabled":
      return action.enabled ? "Showed terrain layer" : "Hid terrain layer";
    case "update-terrain-settings": {
      const keys = Object.keys(action.changes).sort();
      if (keys.length === 1) {
        if (keys[0] === "preset") return "Changed terrain preset";
        if (keys[0] === "seed") return "Changed terrain seed";
        if (keys[0] === "heightScale") return "Changed terrain relief";
      }
      return "Changed terrain settings";
    }
    case "apply-world-prototype":
      return `Applied ${getWorldPrototype(action.prototype).label} layout`;
    case "clear-world":
      return "Cleared tile world";
    case "set-world-grid-size":
      return `Resized tile grid to ${action.gridSize} × ${action.gridSize}`;
    case "paint-world-cell": {
      const brush = getWorldBrushOption(before.world.brush);
      const erasing = action.kind ? action.kind === "void" : !brush.builds;
      return erasing ? "Erased tiles" : `Painted ${brush.label.toLowerCase()} tiles`;
    }
    case "add-character": {
      const added =
        after.world.characters.find(
          (character) =>
            !before.world.characters.some(
              (existing) => existing.id === character.id,
            ),
        ) ?? null;
      return added
        ? `Added character ${quote(getCharacterDisplayName(added))}`
        : "Added character";
    }
    case "update-character": {
      const character =
        after.world.characters.find((entry) => entry.id === action.id) ??
        before.world.characters.find((entry) => entry.id === action.id) ??
        null;
      const name = character
        ? getCharacterDisplayName(character)
        : "character";
      const keys = patchKeys(action.changes);
      if (keys.length === 1) {
        switch (keys[0]) {
          case "name":
            return `Renamed character to ${quote(name)}`;
          case "col":
          case "row":
            return `Moved ${quote(name)}`;
          case "facing":
            return `Turned ${quote(name)}`;
          case "style":
          case "color":
            return `Restyled ${quote(name)}`;
          default:
            break;
        }
      }
      return `Updated ${quote(name)}`;
    }
    case "remove-character": {
      const removed = before.world.characters.find(
        (character) => character.id === action.id,
      );
      return removed
        ? `Removed ${quote(getCharacterDisplayName(removed))}`
        : "Removed character";
    }
    case "add-object": {
      const added = findObject(after, action.object.id) ?? action.object;
      return `Added ${quote(added.name)}`;
    }
    case "remove-object": {
      const removed = findObject(before, action.id);
      return removed ? `Removed ${quote(removed.name)}` : "Removed object";
    }
    case "update-object": {
      const object =
        findObject(after, action.id) ?? findObject(before, action.id);
      const name = object ? object.name : "object";
      const keys = patchKeys(action.changes);
      if (keys.length === 1) {
        switch (keys[0]) {
          case "position":
            return `Moved ${quote(name)}`;
          case "rotation":
            return `Rotated ${quote(name)}`;
          case "scale":
            return `Scaled ${quote(name)}`;
          case "size":
            return `Resized ${quote(name)}`;
          case "color":
            return `Recoloured ${quote(name)}`;
          case "visible":
            return `Changed visibility of ${quote(name)}`;
          default:
            break;
        }
      }
      return `Updated ${quote(name)}`;
    }
    case "toggle-object-visibility": {
      const object = findObject(after, action.id);
      if (!object) return "Changed object visibility";
      return object.visible
        ? `Showed ${quote(object.name)}`
        : `Hid ${quote(object.name)}`;
    }
    case "set-object-locked": {
      const object = findObject(after, action.id);
      const name = object ? quote(object.name) : "object";
      return action.locked ? `Locked ${name}` : `Unlocked ${name}`;
    }
    case "move-object-to-layer": {
      const object = findObject(after, action.id);
      const name = object ? quote(object.name) : "object";
      const target = findLayer(after.layers, action.layerId);
      return target
        ? `Moved ${name} to layer ${quote(getLayerDisplayName(target))}`
        : `Moved ${name} to Ungrouped`;
    }
    case "add-layer": {
      const layer = findLayer(after.layers, action.layer.id);
      return layer
        ? `Added layer ${quote(getLayerDisplayName(layer))}`
        : "Added layer";
    }
    case "rename-layer": {
      const layer = findLayer(after.layers, action.id);
      return layer
        ? `Renamed layer to ${quote(getLayerDisplayName(layer))}`
        : "Renamed layer";
    }
    case "set-layer-visibility": {
      const layer =
        findLayer(after.layers, action.id) ??
        findLayer(before.layers, action.id);
      const name = layer ? quote(getLayerDisplayName(layer)) : "layer";
      return action.visible ? `Showed layer ${name}` : `Hid layer ${name}`;
    }
    case "set-layer-locked": {
      const layer =
        findLayer(after.layers, action.id) ??
        findLayer(before.layers, action.id);
      const name = layer ? quote(getLayerDisplayName(layer)) : "layer";
      return action.locked ? `Locked layer ${name}` : `Unlocked layer ${name}`;
    }
    case "remove-layer": {
      const layer = findLayer(before.layers, action.id);
      return layer
        ? `Removed layer ${quote(getLayerDisplayName(layer))}`
        : "Removed layer";
    }
    case "transform-layer": {
      const layer =
        findLayer(after.layers, action.layerId) ??
        findLayer(before.layers, action.layerId);
      const name = layer ? quote(getLayerDisplayName(layer)) : "layer";
      const verbs: string[] = [];
      if (action.translation) verbs.push("Moved");
      if (action.rotation) verbs.push("Rotated");
      if (action.scale) verbs.push("Scaled");
      return verbs.length === 1
        ? `${verbs[0]} layer ${name}`
        : `Transformed layer ${name}`;
    }
    default:
      return "Edited draft";
  }
}
