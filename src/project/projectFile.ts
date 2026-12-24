import {
  DEFAULT_EXTRUDE_HEIGHT,
  DEFAULT_PROJECT_NAME,
  MAX_PROJECT_NAME_LENGTH,
  type BuilderState,
  type CharacterStyle,
  type Layer,
  type ObjectColor,
  type PrimitiveShape,
  type ProjectData,
  type ProjectWorldData,
  type SceneObject,
  type SceneObjectKind,
  type SceneSize,
  type SceneVector3,
  type WorldCharacter,
  type WorldFacing,
  type WorldGridSize,
} from "../state/builder";
import {
  DEFAULT_LAYER_ID,
  MAX_LAYERS,
  createDefaultLayer,
  normalizeLayerName,
} from "../state/builder/layers";
import {
  isTerrainPresetId,
  normalizeTerrainSettings,
  type TerrainSettings,
} from "../terrain";
import { toFileSlug } from "../utils/download";
import {
  OBJECT_COLORS,
  OBJECT_KIND_LABELS,
  PRIMITIVE_SHAPES,
  SCENE_OBJECT_KINDS,
} from "../utils/sceneCatalog";
import {
  CHARACTER_STYLES,
  WORLD_DEFAULT_GRID_SIZE,
  WORLD_FACINGS,
  WORLD_GRID_SIZES,
  WORLD_TILE_CODE_TO_KIND,
  createEmptyWorldCells,
  encodeWorldRows,
  isInsideWorld,
} from "../world";

export const PROJECT_FILE_FORMAT = "map-builder-3d";
/**
 * v2 added the tile world and characters; v3 adds layers, per-element locks
 * and embedded session history. v1 and v2 files still open cleanly.
 */
export const PROJECT_FILE_VERSION = 3 as const;
export const PROJECT_FILE_EXTENSION = ".mapbuilder.json";

/** Guard rails so a malformed file cannot flood the scene with entries. */
const MAX_PROJECT_OBJECTS = 500;
const MAX_PROJECT_CHARACTERS = 200;

/**
 * On-disk `.mapbuilder.json` document. Terrain heightfields are never stored:
 * preset + seed + relief reproduce them exactly when the project is opened.
 */
export interface ProjectFile extends ProjectData {
  format: typeof PROJECT_FILE_FORMAT;
  version: typeof PROJECT_FILE_VERSION;
  savedAt: string;
}

/** Expected validation/read failures, safe to show directly to the user. */
export class ProjectFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProjectFileError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function includes<T extends string>(
  values: readonly T[],
  value: unknown,
): value is T {
  return (
    typeof value === "string" && (values as readonly string[]).includes(value)
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function readFinite(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ProjectFileError(`${label} is not a valid number.`);
  }
  return value;
}

function readVector3(value: unknown, label: string): SceneVector3 {
  if (!isRecord(value)) {
    throw new ProjectFileError(`${label} is missing or malformed.`);
  }
  return {
    x: readFinite(value.x, `${label} X`),
    y: readFinite(value.y, `${label} Y`),
    z: readFinite(value.z, `${label} Z`),
  };
}

function readSize(value: unknown, label: string): SceneSize {
  if (!isRecord(value)) {
    throw new ProjectFileError(`${label} dimensions are missing or malformed.`);
  }
  return {
    width: clamp(readFinite(value.width, `${label} width`), 0.01, 1000),
    height: clamp(readFinite(value.height, `${label} height`), 0.01, 1000),
    depth: clamp(readFinite(value.depth, `${label} depth`), 0.01, 1000),
  };
}

function createLoadedObjectId(index: number, taken: Set<string>): string {
  let id: string;
  do {
    const random =
      typeof crypto !== "undefined" &&
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    id = `obj-${index}-${random}`;
  } while (taken.has(id));
  return id;
}

function createLoadedCharacterId(
  index: number,
  taken: Set<string>,
): string {
  let id: string;
  do {
    const random =
      typeof crypto !== "undefined" &&
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    id = `char-${index}-${random}`;
  } while (taken.has(id));
  return id;
}

/** Build a clean, plain-object project snapshot from live builder state. */
export function createProjectFile(state: BuilderState): ProjectFile {
  return {
    format: PROJECT_FILE_FORMAT,
    version: PROJECT_FILE_VERSION,
    savedAt: new Date().toISOString(),
    projectName: state.projectName,
    activeShape: state.activeShape,
    extrudeHeight: state.extrudeHeight,
    terrain: {
      enabled: state.terrain.enabled,
      settings: { ...state.terrain.settings },
    },
    world: {
      gridSize: state.world.gridSize,
      rows: encodeWorldRows(state.world.cells, state.world.gridSize),
      characters: state.world.characters.map((character) => ({
        ...character,
      })),
      activeCharacterId: state.world.activeCharacterId,
    },
    layers: state.layers.map((layer) => ({ ...layer })),
    objects: state.objects.map((object) => ({
      ...object,
      position: { ...object.position },
      rotation: { ...object.rotation },
      scale: { ...object.scale },
      size: { ...object.size },
    })),
  };
}

export function serializeProject(state: BuilderState): string {
  return `${JSON.stringify(createProjectFile(state), null, 2)}\n`;
}

export function getProjectFileName(projectName: string): string {
  return `${toFileSlug(projectName, "untitled-terrain")}${PROJECT_FILE_EXTENSION}`;
}

interface ObjectLayerContext {
  /** v3+ files store layer membership and the per-element lock. */
  hasLayerFields: boolean;
  layerIds: ReadonlySet<string>;
  /** v1/v2 files had no layers; their objects join the default layer. */
  defaultLayerId: string | null;
}

function parseProjectObject(
  raw: unknown,
  position: number,
  ids: Set<string>,
  layerContext: ObjectLayerContext,
): SceneObject {
  const label = `Object ${position}`;
  if (!isRecord(raw)) {
    throw new ProjectFileError(`${label} is not valid.`);
  }

  const { kind, color } = raw;
  if (!includes(SCENE_OBJECT_KINDS, kind)) {
    throw new ProjectFileError(`${label} has an unknown kind.`);
  }
  if (!includes(OBJECT_COLORS, color)) {
    throw new ProjectFileError(`${label} has an unknown colour.`);
  }

  let layerId: string | null;
  let locked = false;
  if (layerContext.hasLayerFields) {
    if (raw.layerId === undefined || raw.layerId === null) {
      layerId = null;
    } else if (typeof raw.layerId !== "string") {
      throw new ProjectFileError(`${label} has an invalid layer reference.`);
    } else if (!layerContext.layerIds.has(raw.layerId)) {
      throw new ProjectFileError(
        `${label} refers to a layer that is not in this project.`,
      );
    } else {
      layerId = raw.layerId;
    }

    if (raw.locked !== undefined) {
      if (typeof raw.locked !== "boolean") {
        throw new ProjectFileError(`${label} lock must be true or false.`);
      }
      locked = raw.locked;
    }
  } else {
    layerId = layerContext.defaultLayerId;
  }

  let id: string;
  if (
    typeof raw.id === "string" &&
    raw.id.trim().length > 0 &&
    raw.id.length <= 128 &&
    !ids.has(raw.id)
  ) {
    id = raw.id;
  } else {
    id = createLoadedObjectId(position, ids);
  }
  ids.add(id);

  const fallbackName = `${OBJECT_KIND_LABELS[kind]} ${position}`;
  const name =
    typeof raw.name === "string" && raw.name.trim().length > 0
      ? raw.name.trim().slice(0, 60)
      : fallbackName;

  const rawPosition = readVector3(raw.position, `${label} position`);
  const rawRotation = readVector3(raw.rotation, `${label} rotation`);
  const rawScale = readVector3(raw.scale, `${label} scale`);

  let visible = true;
  if (raw.visible !== undefined) {
    if (typeof raw.visible !== "boolean") {
      throw new ProjectFileError(`${label} visibility must be true or false.`);
    }
    visible = raw.visible;
  }

  const object: SceneObject = {
    id,
    name,
    kind: kind as SceneObjectKind,
    color: color as ObjectColor,
    layerId,
    locked,
    position: {
      x: clamp(rawPosition.x, -1000, 1000),
      y: clamp(rawPosition.y, -1000, 1000),
      z: clamp(rawPosition.z, -1000, 1000),
    },
    rotation: rawRotation,
    scale: {
      x: clamp(Math.abs(rawScale.x), 0.05, 1000),
      y: clamp(Math.abs(rawScale.y), 0.05, 1000),
      z: clamp(Math.abs(rawScale.z), 0.05, 1000),
    },
    size: readSize(raw.size, label),
    visible,
  };

  return object;
}

function parseProjectTerrain(raw: unknown): ProjectData["terrain"] {
  if (!isRecord(raw)) {
    throw new ProjectFileError("Terrain settings are missing from this project.");
  }
  if (typeof raw.enabled !== "boolean") {
    throw new ProjectFileError("The terrain on/off flag in this project is invalid.");
  }
  if (!isRecord(raw.settings)) {
    throw new ProjectFileError("Terrain settings are missing from this project.");
  }

  const { preset, seed, heightScale } = raw.settings;
  if (!isTerrainPresetId(preset)) {
    throw new ProjectFileError(
      "This project uses a terrain preset that is not available.",
    );
  }

  const settings: TerrainSettings = normalizeTerrainSettings({
    preset,
    seed: readFinite(seed, "Terrain seed"),
    heightScale: readFinite(heightScale, "Terrain relief"),
  });

  return { enabled: raw.enabled, settings };
}

/** v1 files predate tile worlds, so they open with a clean empty grid. */
function createLegacyWorld(): ProjectWorldData {
  return {
    gridSize: WORLD_DEFAULT_GRID_SIZE,
    rows: encodeWorldRows(
      createEmptyWorldCells(WORLD_DEFAULT_GRID_SIZE),
      WORLD_DEFAULT_GRID_SIZE,
    ),
    characters: [],
    activeCharacterId: null,
  };
}

/**
 * v1/v2 files had no layers: their objects join one default layer. v3 files
 * carry the full ordered layer list.
 */
function parseProjectLayers(raw: unknown, legacy: boolean): Layer[] {
  if (legacy) return [createDefaultLayer()];

  if (!Array.isArray(raw)) {
    throw new ProjectFileError(
      "The layer list in this project is missing or damaged.",
    );
  }
  if (raw.length > MAX_LAYERS) {
    throw new ProjectFileError(
      `This project contains more than ${MAX_LAYERS} layers, which is too many to open here.`,
    );
  }

  const ids = new Set<string>();
  return raw.map((entry, index) => {
    const label = `Layer ${index + 1}`;
    if (!isRecord(entry)) {
      throw new ProjectFileError(`${label} is not valid.`);
    }
    if (
      typeof entry.id !== "string" ||
      entry.id.trim().length === 0 ||
      entry.id.length > 128
    ) {
      throw new ProjectFileError(`${label} has an invalid id.`);
    }
    if (ids.has(entry.id)) {
      throw new ProjectFileError(
        `${label} repeats a layer id that is already used in this project.`,
      );
    }
    ids.add(entry.id);

    if (entry.name !== undefined && typeof entry.name !== "string") {
      throw new ProjectFileError(`${label} name must be text.`);
    }
    if (typeof entry.visible !== "boolean") {
      throw new ProjectFileError(
        `${label} visibility must be true or false.`,
      );
    }
    if (typeof entry.locked !== "boolean") {
      throw new ProjectFileError(`${label} lock must be true or false.`);
    }

    const name =
      typeof entry.name === "string"
        ? normalizeLayerName(entry.name.trim())
        : "";
    return {
      id: entry.id,
      name: name.length > 0 ? name : `Layer ${index + 1}`,
      visible: entry.visible,
      locked: entry.locked,
    };
  });
}

function parseProjectCharacter(
  raw: unknown,
  position: number,
  gridSize: number,
  ids: Set<string>,
): WorldCharacter {
  const label = `Character ${position}`;
  if (!isRecord(raw)) {
    throw new ProjectFileError(`${label} is not valid.`);
  }

  if (!includes(CHARACTER_STYLES, raw.style)) {
    throw new ProjectFileError(`${label} has an unknown appearance style.`);
  }
  if (!includes(OBJECT_COLORS, raw.color)) {
    throw new ProjectFileError(`${label} has an unknown colour.`);
  }

  const col = readFinite(raw.col, `${label} column`);
  const row = readFinite(raw.row, `${label} row`);
  if (!isInsideWorld(gridSize, col, row)) {
    throw new ProjectFileError(
      `${label} stands outside the ${gridSize} × ${gridSize} tile grid.`,
    );
  }

  let id: string;
  if (
    typeof raw.id === "string" &&
    raw.id.trim().length > 0 &&
    raw.id.length <= 128 &&
    !ids.has(raw.id)
  ) {
    id = raw.id;
  } else {
    id = createLoadedCharacterId(position, ids);
  }
  ids.add(id);

  const name =
    typeof raw.name === "string" && raw.name.trim().length > 0
      ? raw.name.trim().slice(0, 40)
      : `Explorer ${position}`;
  const facing: WorldFacing = includes(WORLD_FACINGS, raw.facing)
    ? raw.facing
    : "s";

  return {
    id,
    name,
    style: raw.style as CharacterStyle,
    color: raw.color as ObjectColor,
    col,
    row,
    facing,
  };
}

function parseProjectWorld(raw: unknown): ProjectWorldData {
  if (!isRecord(raw)) {
    throw new ProjectFileError(
      "The tile world in this project is missing or damaged.",
    );
  }

  if (
    typeof raw.gridSize !== "number" ||
    !(WORLD_GRID_SIZES as readonly number[]).includes(raw.gridSize)
  ) {
    throw new ProjectFileError(
      "The tile-world grid size in this project is not supported.",
    );
  }
  const gridSize = raw.gridSize as WorldGridSize;

  if (!Array.isArray(raw.rows) || raw.rows.length !== gridSize) {
    throw new ProjectFileError(
      `The tile world in this project must have ${gridSize} rows of ${gridSize} tile codes.`,
    );
  }

  const rows: string[] = [];
  for (let row = 0; row < gridSize; row++) {
    const line: unknown = raw.rows[row];
    if (typeof line !== "string" || line.length !== gridSize) {
      throw new ProjectFileError(
        `Tile row ${row + 1} must contain exactly ${gridSize} tile codes.`,
      );
    }
    for (const code of line) {
      if (!(code in WORLD_TILE_CODE_TO_KIND)) {
        throw new ProjectFileError(
          `Tile row ${row + 1} contains an unknown tile code "${code}".`,
        );
      }
    }
    rows.push(line);
  }

  let characters: WorldCharacter[] = [];
  if (raw.characters !== undefined) {
    if (!Array.isArray(raw.characters)) {
      throw new ProjectFileError(
        "The character list in this project is malformed.",
      );
    }
    if (raw.characters.length > MAX_PROJECT_CHARACTERS) {
      throw new ProjectFileError(
        `This project contains more than ${MAX_PROJECT_CHARACTERS} characters, which is too many to open here.`,
      );
    }
    const ids = new Set<string>();
    characters = raw.characters.map((entry: unknown, index: number) =>
      parseProjectCharacter(entry, index + 1, gridSize, ids),
    );
  }

  let activeCharacterId: string | null = characters[0]?.id ?? null;
  if (raw.activeCharacterId !== undefined && raw.activeCharacterId !== null) {
    if (typeof raw.activeCharacterId !== "string") {
      throw new ProjectFileError(
        "The active character in this project is not valid.",
      );
    }
    if (characters.some((character) => character.id === raw.activeCharacterId)) {
      activeCharacterId = raw.activeCharacterId;
    }
  }

  return { gridSize, rows, characters, activeCharacterId };
}

/**
 * Parse and validate project file text. Everything is checked before the
 * caller replaces the current draft, and clear `ProjectFileError` messages
 * explain exactly which field is wrong when a file is damaged.
 */
export function parseProjectFile(text: string): ProjectFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ProjectFileError(
      "That file is not valid JSON, so it cannot be opened as a project.",
    );
  }

  if (!isRecord(raw) || raw.format !== PROJECT_FILE_FORMAT) {
    throw new ProjectFileError(
      "This is not a Map Builder 3D project file. Choose a .mapbuilder.json file saved from the editor.",
    );
  }

  if (typeof raw.version === "number" && raw.version > PROJECT_FILE_VERSION) {
    throw new ProjectFileError(
      "This project was saved with a newer version of Map Builder 3D. Update the app, then try again.",
    );
  }
  if (
    raw.version !== 1 &&
    raw.version !== 2 &&
    raw.version !== PROJECT_FILE_VERSION
  ) {
    throw new ProjectFileError("This project file version is not supported.");
  }
  const legacyWorld = raw.version === 1;
  const legacyLayers = raw.version !== PROJECT_FILE_VERSION;

  if (raw.projectName !== undefined && typeof raw.projectName !== "string") {
    throw new ProjectFileError("The project name in this file is not valid.");
  }
  const projectName =
    typeof raw.projectName === "string" && raw.projectName.trim().length > 0
      ? raw.projectName.trim().slice(0, MAX_PROJECT_NAME_LENGTH)
      : DEFAULT_PROJECT_NAME;

  if (!includes(PRIMITIVE_SHAPES, raw.activeShape)) {
    throw new ProjectFileError(
      "The active shape in this project is not one of the supported shapes.",
    );
  }

  const extrudeHeight = Math.round(
    clamp(
      readFinite(raw.extrudeHeight, "Extrusion height"),
      0.1,
      12,
    ) * 100,
  ) / 100;

  if (!Array.isArray(raw.objects)) {
    throw new ProjectFileError("The object list in this project is missing.");
  }
  if (raw.objects.length > MAX_PROJECT_OBJECTS) {
    throw new ProjectFileError(
      `This project contains more than ${MAX_PROJECT_OBJECTS} objects, which is too many to open here.`,
    );
  }

  const layers = parseProjectLayers(raw.layers, legacyLayers);
  const layerContext: ObjectLayerContext = {
    hasLayerFields: !legacyLayers,
    layerIds: new Set(layers.map((layer) => layer.id)),
    defaultLayerId: legacyLayers
      ? (layers[0]?.id ?? DEFAULT_LAYER_ID)
      : null,
  };

  const ids = new Set<string>();
  const objects = raw.objects.map((entry, index) =>
    parseProjectObject(entry, index + 1, ids, layerContext),
  );

  return {
    format: PROJECT_FILE_FORMAT,
    version: PROJECT_FILE_VERSION,
    savedAt: typeof raw.savedAt === "string" ? raw.savedAt : "",
    projectName,
    activeShape: raw.activeShape as PrimitiveShape,
    extrudeHeight:
      Number.isFinite(extrudeHeight) && extrudeHeight > 0
        ? extrudeHeight
        : DEFAULT_EXTRUDE_HEIGHT,
    terrain: parseProjectTerrain(raw.terrain),
    world: legacyWorld ? createLegacyWorld() : parseProjectWorld(raw.world),
    layers,
    objects,
  };
}
