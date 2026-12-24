import {
  OBJECT_KIND_LABELS,
  type ObjectColor,
  type SceneObjectKind,
} from "../../utils/sceneCatalog";
import type {
  SceneObject,
  SceneSize,
  SceneVector3,
} from "./types";

const DEFAULT_SIZE: Record<SceneObjectKind, SceneSize> = {
  box: { width: 2, height: 2, depth: 2 },
  cylinder: { width: 2, height: 2.4, depth: 2 },
  cone: { width: 2, height: 2.4, depth: 2 },
  sphere: { width: 2, height: 2, depth: 2 },
  plane: { width: 4, height: 0.04, depth: 4 },
  extrusion: { width: 2, height: 1.5, depth: 2 },
};

const DEFAULT_COLOR: Record<SceneObjectKind, ObjectColor> = {
  box: "amber",
  cylinder: "teal",
  cone: "clay",
  sphere: "moss",
  plane: "slate",
  extrusion: "amber",
};

/** Planes hover a hair above the ground grid to avoid z-fighting. */
export const PLANE_REST_Y = 0.02;

function round(value: number, decimals = 3): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** Y position that puts an object's base on the ground plane. */
export function getRestingY(
  kind: SceneObjectKind,
  size: SceneSize,
  scaleY = 1,
): number {
  if (kind === "plane") return PLANE_REST_Y;
  return (size.height * scaleY) / 2;
}

export function createObjectId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `obj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function nextObjectName(
  kind: SceneObjectKind,
  objects: readonly SceneObject[],
): string {
  const label = OBJECT_KIND_LABELS[kind];
  let highest = 0;

  for (const object of objects) {
    if (object.kind !== kind) continue;
    const match = /(\d+)$/.exec(object.name);
    if (match) highest = Math.max(highest, Number(match[1]));
  }

  return `${label} ${highest + 1}`;
}

export interface SceneObjectOverrides {
  position?: Partial<SceneVector3>;
  rotation?: Partial<SceneVector3>;
  scale?: Partial<SceneVector3>;
  size?: Partial<SceneSize>;
  color?: ObjectColor;
  visible?: boolean;
  layerId?: string | null;
  locked?: boolean;
}

/**
 * Build a fresh scene object. Called from event handlers (never inside the
 * reducer) so generated ids and names stay side-effect free from React's view.
 */
export function createSceneObject(
  kind: SceneObjectKind,
  objects: readonly SceneObject[],
  overrides: SceneObjectOverrides = {},
): SceneObject {
  const size: SceneSize = { ...DEFAULT_SIZE[kind], ...overrides.size };
  const scale: SceneVector3 = { x: 1, y: 1, z: 1, ...overrides.scale };

  return {
    id: createObjectId(),
    name: nextObjectName(kind, objects),
    kind,
    color: overrides.color ?? DEFAULT_COLOR[kind],
    layerId: overrides.layerId ?? null,
    locked: overrides.locked ?? false,
    position: {
      x: 0,
      y: getRestingY(kind, size, scale.y),
      z: 0,
      ...overrides.position,
    },
    rotation: { x: 0, y: 0, z: 0, ...overrides.rotation },
    scale,
    size,
    visible: overrides.visible ?? true,
  };
}

/**
 * Create a selected placement draft for the shape or plane tools.
 * `baseY` is the ground height under the clicked point (terrain or water), so
 * objects rest on the surface instead of sinking into the sea floor.
 */
export function createPlacementObject(
  kind: SceneObjectKind,
  objects: readonly SceneObject[],
  point: { x: number; z: number },
  baseY = 0,
  layerId: string | null = null,
): SceneObject {
  const object = createSceneObject(kind, objects, {
    layerId,
    position: { x: point.x, z: point.z },
  });

  if (baseY === 0) return object;

  return {
    ...object,
    position: { ...object.position, y: round(object.position.y + baseY) },
  };
}

/** Copy an object into the same layer, nudged one grid cell. */
export function createDuplicateObject(
  source: SceneObject,
  objects: readonly SceneObject[],
): SceneObject {
  return createSceneObject(source.kind, objects, {
    color: source.color,
    size: source.size,
    scale: source.scale,
    rotation: source.rotation,
    layerId: source.layerId,
    position: {
      x: round(source.position.x + 1),
      y: source.position.y,
      z: round(source.position.z + 1),
    },
  });
}

/**
 * Stack a new extrusion on top of the selected object's footprint.
 * Boxes, planes and earlier extrusions keep their exact width/depth; curved
 * primitives use their scaled width/depth as an approximate footprint.
 */
export function createExtrusionObject(
  source: SceneObject,
  objects: readonly SceneObject[],
  height: number,
): SceneObject {
  const safeHeight = Math.max(0.1, height);
  const footprintWidth = Math.max(
    0.1,
    round(Math.abs(source.size.width * source.scale.x), 2),
  );
  const footprintDepth = Math.max(
    0.1,
    round(Math.abs(source.size.depth * source.scale.z), 2),
  );
  const topY =
    source.kind === "plane"
      ? Math.max(source.position.y, PLANE_REST_Y)
      : source.position.y +
        (source.size.height * Math.abs(source.scale.y)) / 2;

  return createSceneObject("extrusion", objects, {
    color: source.color,
    layerId: source.layerId,
    size: {
      width: footprintWidth,
      height: round(safeHeight, 2),
      depth: footprintDepth,
    },
    position: {
      x: source.position.x,
      y: round(topY + safeHeight / 2),
      z: source.position.z,
    },
  });
}
