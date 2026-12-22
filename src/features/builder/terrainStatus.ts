import type { TerrainStatus } from "../../state/builder";

/** Shared wording for the terrain status chip in the panels. */
export const TERRAIN_STATUS_LABELS: Record<TerrainStatus, string> = {
  idle: "Off",
  generating: "Generating",
  ready: "Ready",
  error: "Error",
};
