import {
  ArrowUpFromLine,
  Box,
  Circle,
  Cone,
  Cylinder,
  Square,
  type LucideIcon,
} from "lucide-react";
import {
  OBJECT_KIND_LABELS,
  PRIMITIVE_SHAPES,
  type PrimitiveShape,
  type SceneObjectKind,
} from "../../utils/sceneCatalog";

/** Icon used for each scene object kind in the outliner and inspector. */
export const OBJECT_KIND_ICONS: Record<SceneObjectKind, LucideIcon> = {
  box: Box,
  cylinder: Cylinder,
  cone: Cone,
  sphere: Circle,
  plane: Square,
  extrusion: ArrowUpFromLine,
};

export interface ShapeOption {
  id: PrimitiveShape;
  label: string;
  icon: LucideIcon;
}

/** Primitive buttons shown in the shape tool options. */
export const SHAPE_OPTIONS: ShapeOption[] = PRIMITIVE_SHAPES.map((id) => ({
  id,
  label: OBJECT_KIND_LABELS[id],
  icon: OBJECT_KIND_ICONS[id],
}));
