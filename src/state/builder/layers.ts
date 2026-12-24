import type { Layer, SceneObject, SceneVector3 } from "./types";

/**
 * Pure layer helpers shared by the reducer, the Three.js viewport, the panels
 * and the exporters. Nothing here touches React or Three.js so every surface
 * agrees on what "visible", "locked" and "member of a layer" mean.
 */

export const DEFAULT_LAYER_ID = "layer-base";
export const DEFAULT_LAYER_NAME = "Layer 1";
export const MAX_LAYERS = 24;
export const MAX_LAYER_NAME_LENGTH = 40;
/** Objects never shrink below this factor when a layer is scaled down. */
export const MIN_LAYER_OBJECT_SCALE = 0.05;

export interface LayerTransformInput {
  translation?: Partial<SceneVector3>;
  rotation?: Partial<SceneVector3>;
  scale?: Partial<SceneVector3>;
}

export interface LayerTransformResult {
  objects: SceneObject[];
  /** Number of objects whose transform actually changed. */
  changed: number;
}

function round(value: number, decimals = 3): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** The built-in layer every fresh workspace starts with. */
export function createDefaultLayer(): Layer {
  return {
    id: DEFAULT_LAYER_ID,
    name: DEFAULT_LAYER_NAME,
    visible: true,
    locked: false,
  };
}

export function createDefaultLayers(): Layer[] {
  return [createDefaultLayer()];
}

function makeLayerId(taken: ReadonlySet<string>): string {
  let id: string;
  do {
    const random =
      typeof crypto !== "undefined" &&
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    id = `layer-${random}`;
  } while (taken.has(id));
  return id;
}

/** Build a fresh layer named after the highest existing "Layer N" number. */
export function createLayer(layers: readonly Layer[]): Layer {
  let highest = 0;
  const taken = new Set<string>();

  for (const layer of layers) {
    taken.add(layer.id);
    const match = /(\d+)\s*$/.exec(layer.name);
    if (match) highest = Math.max(highest, Number(match[1]));
  }

  return {
    id: makeLayerId(taken),
    name: `Layer ${highest + 1}`,
    visible: true,
    locked: false,
  };
}

/** Layer names may be blank while typing; panels show the fallback. */
export function normalizeLayerName(name: string): string {
  return name.slice(0, MAX_LAYER_NAME_LENGTH);
}

export function getLayerDisplayName(layer: Layer): string {
  const trimmed = layer.name.trim();
  return trimmed.length > 0 ? trimmed : "Untitled layer";
}

export function findLayer(
  layers: readonly Layer[],
  layerId: string | null | undefined,
): Layer | null {
  if (!layerId) return null;
  return layers.find((layer) => layer.id === layerId) ?? null;
}

/** Missing layers behave like an ungrouped, unlocked, visible folder. */
export function isLayerVisible(
  layers: readonly Layer[],
  layerId: string | null | undefined,
): boolean {
  const layer = findLayer(layers, layerId);
  return layer ? layer.visible : true;
}

export function isLayerLocked(
  layers: readonly Layer[],
  layerId: string | null | undefined,
): boolean {
  return findLayer(layers, layerId)?.locked ?? false;
}

/** An element is protected when it or its layer is locked. */
export function isObjectLocked(
  object: SceneObject,
  layers: readonly Layer[],
): boolean {
  return object.locked || isLayerLocked(layers, object.layerId);
}

/** Effective visibility: both the element and its layer must be shown. */
export function isObjectEffectivelyVisible(
  object: SceneObject,
  layers: readonly Layer[],
): boolean {
  return object.visible && isLayerVisible(layers, object.layerId);
}

/** Objects that should be rendered and exported. */
export function getVisibleObjects(
  objects: readonly SceneObject[],
  layers: readonly Layer[],
): SceneObject[] {
  return objects.filter((object) => isObjectEffectivelyVisible(object, layers));
}

export function getLayerMembers(
  objects: readonly SceneObject[],
  layerId: string,
): SceneObject[] {
  return objects.filter((object) => object.layerId === layerId);
}

export function getUngroupedObjects(
  objects: readonly SceneObject[],
): SceneObject[] {
  return objects.filter((object) => object.layerId === null);
}

/**
 * Members a bulk layer transform applies to: shown, individually unlocked
 * elements of a visible, unlocked layer. Hidden or locked elements stay put.
 */
export function getLayerTransformTargets(
  objects: readonly SceneObject[],
  layers: readonly Layer[],
  layerId: string,
): SceneObject[] {
  const layer = findLayer(layers, layerId);
  if (!layer || !layer.visible || layer.locked) return [];

  return objects.filter(
    (object) =>
      object.layerId === layerId && object.visible && !object.locked,
  );
}

/** Shared pivot (centroid of member origins) for a layer transform. */
export function getLayerPivot(
  targets: readonly SceneObject[],
): SceneVector3 | null {
  if (targets.length === 0) return null;

  let x = 0;
  let y = 0;
  let z = 0;
  for (const object of targets) {
    x += object.position.x;
    y += object.position.y;
    z += object.position.z;
  }

  return {
    x: x / targets.length,
    y: y / targets.length,
    z: z / targets.length,
  };
}

export function isIdentityLayerTransform(input: LayerTransformInput): boolean {
  const t = input.translation;
  const r = input.rotation;
  const s = input.scale;
  const near = (value: number | undefined, identity: number) =>
    Math.abs(finiteOr(value, identity) - identity) < 1e-9;

  return (
    near(t?.x, 0) &&
    near(t?.y, 0) &&
    near(t?.z, 0) &&
    near(r?.x, 0) &&
    near(r?.y, 0) &&
    near(r?.z, 0) &&
    near(s?.x, 1) &&
    near(s?.y, 1) &&
    near(s?.z, 1)
  );
}

/**
 * Rotate a vector by XYZ Euler angles in degrees. Matches Three.js
 * `Euler` order "XYZ" so group rotation lines up with the object rotation
 * fields used everywhere else in the editor.
 */
function rotateEulerXyz(
  x: number,
  y: number,
  z: number,
  rotation: SceneVector3,
): SceneVector3 {
  const rx = (rotation.x * Math.PI) / 180;
  const ry = (rotation.y * Math.PI) / 180;
  const rz = (rotation.z * Math.PI) / 180;

  const a = Math.cos(rx);
  const b = Math.sin(rx);
  const c = Math.cos(ry);
  const d = Math.sin(ry);
  const e = Math.cos(rz);
  const f = Math.sin(rz);

  const ae = a * e;
  const af = a * f;
  const be = b * e;
  const bf = b * f;

  return {
    x: c * e * x - c * f * y + d * z,
    y: (af + be * d) * x + (ae - bf * d) * y - b * c * z,
    z: (bf - ae * d) * x + (be + af * d) * y + a * c * z,
  };
}

/**
 * Move, rotate and scale every eligible member of a layer around the
 * shared centroid of their origins. One pure pass: the reducer dispatches a
 * single action, so history records the whole bulk edit as one step.
 */
export function applyLayerTransform(
  objects: readonly SceneObject[],
  layers: readonly Layer[],
  layerId: string,
  input: LayerTransformInput,
): LayerTransformResult {
  const targets = getLayerTransformTargets(objects, layers, layerId);
  const pivot = getLayerPivot(targets);
  if (!pivot || isIdentityLayerTransform(input)) {
    return { objects: objects as SceneObject[], changed: 0 };
  }

  const translation: SceneVector3 = {
    x: finiteOr(input.translation?.x, 0),
    y: finiteOr(input.translation?.y, 0),
    z: finiteOr(input.translation?.z, 0),
  };
  const rotation: SceneVector3 = {
    x: finiteOr(input.rotation?.x, 0),
    y: finiteOr(input.rotation?.y, 0),
    z: finiteOr(input.rotation?.z, 0),
  };
  const scale: SceneVector3 = {
    x: Math.max(MIN_LAYER_OBJECT_SCALE, finiteOr(input.scale?.x, 1)),
    y: Math.max(MIN_LAYER_OBJECT_SCALE, finiteOr(input.scale?.y, 1)),
    z: Math.max(MIN_LAYER_OBJECT_SCALE, finiteOr(input.scale?.z, 1)),
  };

  const targetIds = new Set(targets.map((target) => target.id));
  let changed = 0;

  const nextObjects = objects.map((object) => {
    if (!targetIds.has(object.id)) return object;

    const localX = (object.position.x - pivot.x) * scale.x;
    const localY = (object.position.y - pivot.y) * scale.y;
    const localZ = (object.position.z - pivot.z) * scale.z;
    const rotated = rotateEulerXyz(localX, localY, localZ, rotation);

    changed += 1;
    return {
      ...object,
      position: {
        x: round(pivot.x + translation.x + rotated.x),
        y: round(pivot.y + translation.y + rotated.y),
        z: round(pivot.z + translation.z + rotated.z),
      },
      rotation: {
        x: round(object.rotation.x + rotation.x),
        y: round(object.rotation.y + rotation.y),
        z: round(object.rotation.z + rotation.z),
      },
      scale: {
        x: round(Math.max(MIN_LAYER_OBJECT_SCALE, object.scale.x * scale.x)),
        y: round(Math.max(MIN_LAYER_OBJECT_SCALE, object.scale.y * scale.y)),
        z: round(Math.max(MIN_LAYER_OBJECT_SCALE, object.scale.z * scale.z)),
      },
    };
  });

  return { objects: nextObjects, changed };
}
