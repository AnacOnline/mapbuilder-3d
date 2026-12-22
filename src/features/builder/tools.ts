import {
  ArrowUpFromLine,
  Box,
  MousePointer2,
  Move3D,
  Rotate3D,
  Scaling,
  SquareDashed,
  type LucideIcon,
} from "lucide-react";
import type { BuilderTool } from "../../state/builder";

export type ToolGroup = "transform" | "create";

export interface BuilderToolDefinition {
  id: BuilderTool;
  label: string;
  description: string;
  icon: LucideIcon;
  group: ToolGroup;
}

/**
 * Single source of truth for the tools shown in the rail and explained in the
 * Guide tab. Adding a tool starts here, then the viewport handles its id.
 */
export const BUILDER_TOOLS: BuilderToolDefinition[] = [
  {
    id: "select",
    label: "Select",
    description: "Pick objects in the viewport or the scene list.",
    icon: MousePointer2,
    group: "transform",
  },
  {
    id: "move",
    label: "Move",
    description: "Drag a selection along the world axes.",
    icon: Move3D,
    group: "transform",
  },
  {
    id: "rotate",
    label: "Rotate",
    description: "Turn a selection around its pivot.",
    icon: Rotate3D,
    group: "transform",
  },
  {
    id: "scale",
    label: "Scale",
    description: "Resize a selection from its center.",
    icon: Scaling,
    group: "transform",
  },
  {
    id: "plane",
    label: "Draw plane",
    description: "Draw a flat quad on the ground to start new geometry.",
    icon: SquareDashed,
    group: "create",
  },
  {
    id: "shape",
    label: "Add shape",
    description: "Place a box, cylinder, cone or sphere in the scene.",
    icon: Box,
    group: "create",
  },
  {
    id: "extrude",
    label: "Extrude",
    description: "Pull a new section up from a selected plane.",
    icon: ArrowUpFromLine,
    group: "create",
  },
];

export function getToolById(id: BuilderTool): BuilderToolDefinition {
  return BUILDER_TOOLS.find((tool) => tool.id === id) ?? BUILDER_TOOLS[0];
}
