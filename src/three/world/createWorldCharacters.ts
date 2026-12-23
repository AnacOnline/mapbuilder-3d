import { Group, Vector3, type Camera } from "three";
import {
  cellToWorld,
  type WorldCharacter,
} from "../../world";
import {
  CHARACTER_FACING_YAW,
  createCharacterFigure,
  disposeCharacterFigure,
  getCharacterFigureKey,
  type CharacterFigure,
} from "./createCharacterFigure";

/** Snapshot of the cast as both views should draw it. */
export interface WorldCharactersData {
  gridSize: number;
  characters: readonly WorldCharacter[];
  activeCharacterId: string | null;
}

/**
 * Viewport facade for explorers: owns one figure per character, reconciles
 * them from plain data and animates tile steps, turning, the active ring pulse
 * and 2D billboards once per frame.
 */
export interface WorldCharactersSurface {
  root: Group;
  sync(data: WorldCharactersData): void;
  /** Advance easing, pulsing and billboards. Call once per rendered frame. */
  update(deltaSeconds: number, camera: Camera): void;
  /** Live (eased) world position of a character, used by the follow camera. */
  getPosition(characterId: string): Vector3 | null;
  dispose(): void;
}

/** Shortest signed angle from `from` to `to`, in (-π, π]. */
function shortestAngle(from: number, to: number): number {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export function createWorldCharacters(): WorldCharactersSurface {
  const root = new Group();
  root.name = "world-characters";
  const figures = new Map<string, CharacterFigure>();
  let pulseTime = 0;

  const attach = (figure: CharacterFigure) => {
    figures.set(figure.id, figure);
    root.add(figure.group);
  };

  const surface: WorldCharactersSurface = {
    root,

    sync(data) {
      const seen = new Set<string>();

      for (const character of data.characters) {
        seen.add(character.id);
        const active = character.id === data.activeCharacterId;
        const key = getCharacterFigureKey(character, active);
        const cell = cellToWorld(data.gridSize, character.col, character.row);
        let figure = figures.get(character.id);

        if (figure && figure.key !== key) {
          // Style, colour or active state changed: rebuild in place so the
          // figure keeps its eased position instead of popping to the cell.
          const previousPosition = figure.group.position.clone();
          disposeCharacterFigure(figure);
          figure = createCharacterFigure(character, active);
          figure.group.position.copy(previousPosition);
          attach(figure);
        } else if (!figure) {
          figure = createCharacterFigure(character, active);
          figure.group.position.set(cell.x, 0, cell.z);
          attach(figure);
        }

        figure.target.set(cell.x, 0, cell.z);
        figure.targetYaw = CHARACTER_FACING_YAW[character.facing];
      }

      for (const [id, figure] of figures) {
        if (seen.has(id)) continue;
        disposeCharacterFigure(figure);
        figures.delete(id);
      }
    },

    update(deltaSeconds, camera) {
      const dt = Math.min(Math.max(deltaSeconds, 0), 0.05);
      const ease = 1 - Math.exp(-16 * dt);
      pulseTime += dt;
      const pulse = 0.5 + 0.5 * Math.sin(pulseTime * 4.2);

      for (const figure of figures.values()) {
        const group = figure.group;

        group.position.x += (figure.target.x - group.position.x) * ease;
        group.position.z += (figure.target.z - group.position.z) * ease;

        const yawDelta = shortestAngle(
          figure.facing.rotation.y,
          figure.targetYaw,
        );
        figure.facing.rotation.y += yawDelta * ease;

        if (figure.activeRing.visible) {
          const scale = 1 + pulse * 0.08;
          figure.activeRing.scale.set(scale, scale, 1);
          figure.activeRingMaterial.opacity = 0.72 + pulse * 0.28;
        }

        if (figure.billboard) {
          // Y-axis billboard: the standee turns to face the camera wherever
          // the user orbits, while the facing arrow on the ground keeps yaw.
          figure.billboard.rotation.y = Math.atan2(
            camera.position.x - group.position.x,
            camera.position.z - group.position.z,
          );
        }
      }
    },

    getPosition(characterId) {
      return figures.get(characterId)?.group.position ?? null;
    },

    dispose() {
      for (const figure of figures.values()) {
        disposeCharacterFigure(figure);
      }
      figures.clear();
      root.clear();
    },
  };

  return surface;
}
