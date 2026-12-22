/**
 * Shared catalogue for scene objects.
 * Kept outside React and Three.js so the state layer, the renderer and the
 * styles can all agree on the same shapes and colour identifiers.
 */

export const OBJECT_COLORS = [
  "amber",
  "teal",
  "moss",
  "clay",
  "slate",
  "plum",
  "cream",
] as const;

export type ObjectColor = (typeof OBJECT_COLORS)[number];

export const OBJECT_COLOR_LABELS: Record<ObjectColor, string> = {
  amber: "Amber",
  teal: "Teal",
  moss: "Moss",
  clay: "Clay",
  slate: "Slate",
  plum: "Plum",
  cream: "Cream",
};

/** Hex values consumed by Three.js materials (mirrors the CSS swatches). */
export const OBJECT_COLOR_HEX: Record<ObjectColor, string> = {
  amber: "#f4ac62",
  teal: "#7ad9d2",
  moss: "#79c2a3",
  clay: "#e07a5f",
  slate: "#8fa8c9",
  plum: "#c18fd6",
  cream: "#f0e6cf",
};

/** Primitives that can be placed with the shape tool. */
export const PRIMITIVE_SHAPES = ["box", "cylinder", "cone", "sphere"] as const;
export type PrimitiveShape = (typeof PRIMITIVE_SHAPES)[number];

/** Every object kind that can live in the scene, including generated ones. */
export const SCENE_OBJECT_KINDS = [
  ...PRIMITIVE_SHAPES,
  "plane",
  "extrusion",
] as const;
export type SceneObjectKind = (typeof SCENE_OBJECT_KINDS)[number];

export const OBJECT_KIND_LABELS: Record<SceneObjectKind, string> = {
  box: "Box",
  cylinder: "Cylinder",
  cone: "Cone",
  sphere: "Sphere",
  plane: "Plane",
  extrusion: "Extrusion",
};
