import { OBJECT_COLOR_HEX, type ObjectColor } from "../../utils/sceneCatalog";
import type { CharacterStyle, WorldFacing } from "../../world";

/** Minimal character description needed to draw a top-down token. */
export interface WorldCharacterToken {
  style: CharacterStyle;
  color: ObjectColor;
  facing: WorldFacing;
}

const FACING_DIRECTIONS: Record<WorldFacing, readonly [number, number]> = {
  n: [0, -1],
  e: [1, 0],
  s: [0, 1],
  w: [-1, 0],
};

/**
 * Draw one explorer token centred on (cx, cy) inside a cell of `cellSize` px.
 * 2D characters read as flat board-game tokens, 3D characters as little
 * figurines seen from above, so both styles stay recognisable on the map.
 */
export function drawWorldCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  cellSize: number,
  character: WorldCharacterToken,
  active: boolean,
): void {
  const [dx, dy] = FACING_DIRECTIONS[character.facing];
  const color = OBJECT_COLOR_HEX[character.color];
  const outline = "rgba(7, 16, 13, 0.88)";
  const s = cellSize;

  ctx.save();
  ctx.lineJoin = "round";

  if (active) {
    // Amber ring marks the character that Explore mode would move.
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.43, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(7, 16, 13, 0.72)";
    ctx.lineWidth = Math.max(3, s * 0.14);
    ctx.stroke();
    ctx.strokeStyle = "#ffc987";
    ctx.lineWidth = Math.max(1.5, s * 0.07);
    ctx.stroke();
  }

  if (character.style === "2d") {
    // Flat token: rounded badge with a rim and a facing pointer on its edge.
    const half = s * 0.3;
    const radius = Math.max(2, s * 0.14);
    ctx.beginPath();
    ctx.roundRect(cx - half, cy - half, half * 2, half * 2, radius);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.5, s * 0.07);
    ctx.stroke();

    const inset = Math.max(1.2, s * 0.06);
    ctx.beginPath();
    ctx.roundRect(
      cx - half + inset,
      cy - half + inset,
      (half - inset) * 2,
      (half - inset) * 2,
      Math.max(1, radius - inset),
    );
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = Math.max(1, s * 0.035);
    ctx.stroke();

    const tipX = cx + dx * s * 0.44;
    const tipY = cy + dy * s * 0.44;
    const baseX = cx + dx * s * 0.25;
    const baseY = cy + dy * s * 0.25;
    const spread = s * 0.13;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(baseX - dy * spread, baseY + dx * spread);
    ctx.lineTo(baseX + dy * spread, baseY - dx * spread);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1, s * 0.045);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 3D figurine seen from above: soft shadow, shoulders and a round head.
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.16, s * 0.3, s * 0.14, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.09, s * 0.27, s * 0.19, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.2, s * 0.055);
  ctx.stroke();

  const headX = cx + dx * s * 0.02;
  const headY = cy - s * 0.06 + dy * s * 0.02;
  ctx.beginPath();
  ctx.arc(headX, headY, s * 0.185, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(headX - s * 0.03, headY - s * 0.04, s * 0.12, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(headX, headY, s * 0.185, 0, Math.PI * 2);
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.2, s * 0.055);
  ctx.stroke();

  // Facing pip on the leading edge of the head.
  const pipX = cx + dx * s * 0.3;
  const pipY = cy - s * 0.02 + dy * s * 0.3;
  ctx.beginPath();
  ctx.arc(pipX, pipY, Math.max(1.2, s * 0.06), 0, Math.PI * 2);
  ctx.fillStyle = "#f8fdfb";
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1, s * 0.035);
  ctx.stroke();

  ctx.restore();
}
