import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type Texture,
} from "three";
import { drawWorldCharacter } from "../../canvas/world/drawWorldCharacter";
import { OBJECT_COLOR_HEX, type ObjectColor } from "../../utils/sceneCatalog";
import type { WorldCharacter, WorldFacing } from "../../world";

/** Feet, rings and standees rest just above the tile slabs (floor top ≈ 0.13). */
export const CHARACTER_BASE_Y = 0.14;

/** Yaw that turns a figure whose front faces -Z toward each world direction. */
export const CHARACTER_FACING_YAW: Record<WorldFacing, number> = {
  n: 0,
  e: -Math.PI / 2,
  s: Math.PI,
  w: Math.PI / 2,
};

const SKIN_COLOR = "#f1d2b0";
const DARK_TRIM = "#22352f";
const BADGE_COLOR = "#f7f0dc";
const TOKEN_CANVAS_SIZE = 256;
const TOKEN_PLANE_SIZE = 0.84;

/** One character in the 3D scene: root group plus the parts animated per frame. */
export interface CharacterFigure {
  id: string;
  /** Root group positioned at the cell centre and eased between steps. */
  group: Group;
  /** Child rotated by facing yaw: the figurine or the 2D ground arrow. */
  facing: Group;
  /** Camera-facing standee for 2D tokens; null for 3D figurines. */
  billboard: Mesh | null;
  /** Amber ring under the active character, pulsed by the characters surface. */
  activeRing: Mesh;
  activeRingMaterial: MeshBasicMaterial;
  /** Cell centre the root eases toward. */
  target: Vector3;
  targetYaw: number;
  /** Visual fingerprint; a change means the figure must be rebuilt. */
  key: string;
  /** Owned canvas texture for 2D tokens, disposed with the figure. */
  texture: Texture | null;
}

export function getCharacterFigureKey(
  character: WorldCharacter,
  active: boolean,
): string {
  return `${character.style}|${character.color}|${active ? "active" : "idle"}`;
}

/**
 * Paint the 2D map token onto a canvas texture. Reusing the exact same canvas
 * art for the 2D map and the 3D standee keeps both views visually in sync.
 */
function createTokenTexture(color: ObjectColor): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = TOKEN_CANVAS_SIZE;
  canvas.height = TOKEN_CANVAS_SIZE;
  const context = canvas.getContext("2d");

  if (context) {
    // A slightly oversized cell lets the badge fill the plane while the
    // facing pointer tip (0.44 × cellSize) still fits inside the canvas.
    const cellSize = TOKEN_CANVAS_SIZE * 1.12;
    drawWorldCharacter(
      context,
      TOKEN_CANVAS_SIZE / 2,
      TOKEN_CANVAS_SIZE / 2,
      cellSize,
      { style: "2d", color, facing: "s" },
      false,
    );
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Little explorer figurine: feet, torso with a badge, hands, head and cap. */
function buildFigurine(parent: Group, colorHex: string): void {
  const base = CHARACTER_BASE_Y;
  const capShade = `#${new Color(colorHex)
    .multiplyScalar(0.68)
    .getHexString()}`;

  const add = (mesh: Mesh, name: string, castShadow = true) => {
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = false;
    parent.add(mesh);
  };

  const feet = new Mesh(
    new CylinderGeometry(0.16, 0.2, 0.12, 20),
    new MeshStandardMaterial({ color: DARK_TRIM, roughness: 0.85 }),
  );
  feet.position.y = base + 0.06;
  add(feet, "character-feet");

  const torso = new Mesh(
    new CylinderGeometry(0.12, 0.19, 0.4, 20),
    new MeshStandardMaterial({ color: colorHex, roughness: 0.68 }),
  );
  torso.position.y = base + 0.32;
  add(torso, "character-torso");

  const badge = new Mesh(
    new BoxGeometry(0.09, 0.09, 0.035),
    new MeshStandardMaterial({ color: BADGE_COLOR, roughness: 0.5 }),
  );
  badge.position.set(0, base + 0.4, -0.145);
  badge.rotation.z = Math.PI / 4;
  add(badge, "character-badge", false);

  for (const side of [-1, 1]) {
    const hand = new Mesh(
      new SphereGeometry(0.055, 14, 10),
      new MeshStandardMaterial({ color: colorHex, roughness: 0.68 }),
    );
    hand.position.set(side * 0.185, base + 0.3, -0.03);
    add(hand, "character-hand");
  }

  const head = new Mesh(
    new SphereGeometry(0.155, 22, 16),
    new MeshStandardMaterial({ color: SKIN_COLOR, roughness: 0.62 }),
  );
  head.position.y = base + 0.67;
  add(head, "character-head");

  const nose = new Mesh(
    new SphereGeometry(0.032, 12, 10),
    new MeshStandardMaterial({ color: SKIN_COLOR, roughness: 0.62 }),
  );
  nose.position.set(0, base + 0.655, -0.152);
  add(nose, "character-nose", false);

  // Top half of a sphere reads as a cap; the brim marks the front (-Z).
  const cap = new Mesh(
    new SphereGeometry(0.17, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new MeshStandardMaterial({ color: colorHex, roughness: 0.58 }),
  );
  cap.position.y = base + 0.69;
  add(cap, "character-cap");

  const brim = new Mesh(
    new BoxGeometry(0.25, 0.035, 0.17),
    new MeshStandardMaterial({ color: capShade, roughness: 0.62 }),
  );
  brim.position.set(0, base + 0.705, -0.165);
  add(brim, "character-brim");
}

/** Ground arrow drawn in front of a 2D standee to show which way it faces. */
function buildFacingArrow(parent: Group, colorHex: string): void {
  const shape = new Shape();
  shape.moveTo(0, 0.17);
  shape.lineTo(0.115, 0.01);
  shape.lineTo(0, 0.055);
  shape.lineTo(-0.115, 0.01);
  shape.closePath();
  const geometry = new ShapeGeometry(shape);

  const outline = new Mesh(
    geometry,
    new MeshBasicMaterial({
      color: "#06110e",
      transparent: true,
      opacity: 0.72,
      side: DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  outline.name = "character-arrow-outline";
  outline.rotation.x = -Math.PI / 2;
  outline.scale.setScalar(1.35);
  outline.position.set(0, CHARACTER_BASE_Y + 0.01, -0.34);
  outline.renderOrder = 3;
  parent.add(outline);

  const arrow = new Mesh(
    geometry,
    new MeshBasicMaterial({
      color: colorHex,
      side: DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  arrow.name = "character-arrow";
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.set(0, CHARACTER_BASE_Y + 0.014, -0.34);
  arrow.renderOrder = 4;
  parent.add(arrow);
}

/**
 * Build one explorer for the 3D viewport. Both styles share a ground ring
 * (amber and pulsing when active); the 3D style stands a small figurine on it
 * and the 2D style props up a camera-facing token with a facing arrow.
 */
export function createCharacterFigure(
  character: WorldCharacter,
  active: boolean,
): CharacterFigure {
  const colorHex = OBJECT_COLOR_HEX[character.color];
  const group = new Group();
  group.name = `world-character-${character.id}`;

  const baseRing = new Mesh(
    new RingGeometry(0.24, 0.3, 28),
    new MeshBasicMaterial({
      color: "#06110e",
      transparent: true,
      opacity: 0.55,
      side: DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  baseRing.name = "character-base-ring";
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = CHARACTER_BASE_Y + 0.008;
  baseRing.renderOrder = 3;
  group.add(baseRing);

  const activeRingMaterial = new MeshBasicMaterial({
    color: "#ffc987",
    transparent: true,
    opacity: 0.95,
    side: DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const activeRing = new Mesh(
    new RingGeometry(0.33, 0.43, 36),
    activeRingMaterial,
  );
  activeRing.name = "character-active-ring";
  activeRing.rotation.x = -Math.PI / 2;
  activeRing.position.y = CHARACTER_BASE_Y + 0.012;
  activeRing.renderOrder = 4;
  activeRing.visible = active;
  group.add(activeRing);

  const facing = new Group();
  facing.name = "character-facing";
  facing.rotation.y = CHARACTER_FACING_YAW[character.facing];
  group.add(facing);

  let billboard: Mesh | null = null;
  let texture: Texture | null = null;

  if (character.style === "2d") {
    texture = createTokenTexture(character.color);
    billboard = new Mesh(
      new PlaneGeometry(TOKEN_PLANE_SIZE, TOKEN_PLANE_SIZE),
      new MeshBasicMaterial({
        map: texture,
        transparent: true,
        alphaTest: 0.05,
        side: DoubleSide,
        toneMapped: false,
      }),
    );
    billboard.name = "character-billboard";
    billboard.position.y = CHARACTER_BASE_Y + TOKEN_PLANE_SIZE / 2;
    billboard.renderOrder = 5;
    group.add(billboard);
    buildFacingArrow(facing, colorHex);
  } else {
    buildFigurine(facing, colorHex);
  }

  return {
    id: character.id,
    group,
    facing,
    billboard,
    activeRing,
    activeRingMaterial,
    target: new Vector3(),
    targetYaw: CHARACTER_FACING_YAW[character.facing],
    key: getCharacterFigureKey(character, active),
    texture,
  };
}

/** Release every geometry, material and texture owned by a figure. */
export function disposeCharacterFigure(figure: CharacterFigure): void {
  figure.group.removeFromParent();
  figure.group.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    const materials = Array.isArray(node.material)
      ? node.material
      : [node.material];
    for (const material of materials) {
      material.dispose();
    }
  });
  figure.texture?.dispose();
  figure.group.clear();
}
