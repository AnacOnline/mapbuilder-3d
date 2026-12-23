import {
  ArrowUpFromLine,
  Box,
  MousePointer2,
  Move3D,
  Paintbrush,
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
  /** Single-key keyboard shortcut shown in tooltips and the guide. */
  shortcut: string;
}

/**
 * Single source of truth for the tools shown in the rail, tool options,
 * keyboard shortcuts and guide. Adding a tool starts here.
 */
export const BUILDER_TOOLS: BuilderToolDefinition[] = [
  {
    id: "select",
    label: "Select",
    description: "Pick objects in the viewport or the scene list.",
    icon: MousePointer2,
    group: "transform",
    shortcut: "V",
  },
  {
    id: "move",
    label: "Move",
    description: "Drag the move gizmo along world axes (0.5 unit snap).",
    icon: Move3D,
    group: "transform",
    shortcut: "G",
  },
  {
    id: "rotate",
    label: "Rotate",
    description: "Turn the selection around its pivot in 15° steps.",
    icon: Rotate3D,
    group: "transform",
    shortcut: "R",
  },
  {
    id: "scale",
    label: "Scale",
    description: "Resize the selection from its centre (0.1 snap).",
    icon: Scaling,
    group: "transform",
    shortcut: "S",
  },
  {
    id: "plane",
    label: "Draw plane",
    description: "Click the ground to place a flat 4 × 4 plane.",
    icon: SquareDashed,
    group: "create",
    shortcut: "P",
  },
  {
    id: "shape",
    label: "Add shape",
    description: "Click the ground to place the active primitive.",
    icon: Box,
    group: "create",
    shortcut: "A",
  },
  {
    id: "extrude",
    label: "Extrude",
    description: "Stack a new extrusion on the selected object's top.",
    icon: ArrowUpFromLine,
    group: "create",
    shortcut: "E",
  },
  {
    id: "paint",
    label: "Tiles",
    description:
      "Click or drag on the ground to paint with the active tile brush.",
    icon: Paintbrush,
    group: "create",
    shortcut: "T",
  },
];

export function getToolById(id: BuilderTool): BuilderToolDefinition {
  return BUILDER_TOOLS.find((tool) => tool.id === id) ?? BUILDER_TOOLS[0];
}
