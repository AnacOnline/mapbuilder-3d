import {
  WORLD_TILE_DEFINITIONS,
  cellIndex,
  type WorldMapData,
} from "../../world";

/**
 * Paint a tile world as one pixel per cell. Meant for small previews: set the
 * canvas width/height to the grid size and let CSS stretch it with
 * `image-rendering: pixelated`. Void cells stay transparent.
 */
export function drawWorldPreview(
  canvas: HTMLCanvasElement,
  data: WorldMapData,
): void {
  const context = canvas.getContext("2d");
  if (!context) return;

  const { gridSize, cells } = data;
  canvas.width = gridSize;
  canvas.height = gridSize;
  context.clearRect(0, 0, gridSize, gridSize);

  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      const kind = cells[cellIndex(gridSize, col, row)];
      if (!kind || kind === "void") continue;

      context.fillStyle = WORLD_TILE_DEFINITIONS[kind].color;
      context.fillRect(col, row, 1, 1);
    }
  }
}
