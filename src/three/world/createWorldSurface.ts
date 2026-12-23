import {
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
} from "three";
import {
  cellToWorld,
  isInsideWorld,
  type WorldCell,
  type WorldMapData,
} from "../../world";
import { disposeObject3D } from "../shared/disposeObject3D";
import { buildWorldTileGroup } from "./buildWorldTileGroup";

export interface WorldSurface {
  root: Group;
  /** Rebuild tile meshes when the grid or any cell changed. */
  update(data: WorldMapData): void;
  setWireframe(enabled: boolean): void;
  /** Highlight the cell under the pointer while the Tiles tool is active. */
  setHover(cell: WorldCell | null): void;
  dispose(): void;
}

/**
 * Viewport facade for the tile world: one root group holding a subtle base
 * plate (so the paint area reads clearly on the stage), the instanced tile
 * meshes, and a flat hover marker drawn above everything for click feedback.
 */
export function createWorldSurface(
  initial: WorldMapData,
  wireframe: boolean,
): WorldSurface {
  const root = new Group();
  root.name = "world-surface";

  // Base plate sits below the grid helper (y = 0.002) so its lines still show
  // across the paint area, and below every tile slab.
  const baseGeometry = new PlaneGeometry(1, 1);
  const baseMaterial = new MeshStandardMaterial({
    color: "#0e211b",
    roughness: 0.96,
    metalness: 0,
  });
  const base = new Mesh(baseGeometry, baseMaterial);
  base.name = "world-base";
  base.rotation.x = -Math.PI / 2;
  base.position.y = 0;
  base.receiveShadow = true;
  root.add(base);

  const tiles = new Group();
  tiles.name = "world-tiles-host";
  root.add(tiles);

  const hoverGeometry = new PlaneGeometry(0.96, 0.96);
  const hoverMaterial = new MeshBasicMaterial({
    color: "#ffc382",
    transparent: true,
    opacity: 0.4,
    depthTest: false,
    depthWrite: false,
    side: DoubleSide,
  });
  const hover = new Mesh(hoverGeometry, hoverMaterial);
  hover.name = "world-hover";
  hover.rotation.x = -Math.PI / 2;
  hover.renderOrder = 30;
  hover.visible = false;
  root.add(hover);

  let data = initial;
  let wireframeEnabled = wireframe;
  let hoveredCell: WorldCell | null = null;
  let baseGridSize = 0;

  const applyBase = () => {
    if (baseGridSize === data.gridSize) return;
    baseGridSize = data.gridSize;
    const size = data.gridSize + 0.5;
    base.scale.set(size, size, 1);
  };

  const applyHover = () => {
    if (
      !hoveredCell ||
      !isInsideWorld(data.gridSize, hoveredCell.col, hoveredCell.row)
    ) {
      hover.visible = false;
      return;
    }
    const point = cellToWorld(data.gridSize, hoveredCell.col, hoveredCell.row);
    hover.position.set(point.x, 0.24, point.z);
    hover.visible = true;
  };

  const rebuild = () => {
    disposeObject3D(tiles);
    tiles.clear();
    const group = buildWorldTileGroup(data, {
      instanced: true,
      wireframe: wireframeEnabled,
    });
    tiles.add(group);
  };

  applyBase();
  rebuild();

  const surface: WorldSurface = {
    root,
    update(next) {
      if (next.gridSize === data.gridSize && next.cells === data.cells) {
        return;
      }
      data = next;
      applyBase();
      rebuild();
      applyHover();
    },
    setWireframe(enabled) {
      if (wireframeEnabled === enabled) return;
      wireframeEnabled = enabled;
      tiles.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        const materials = Array.isArray(node.material)
          ? node.material
          : [node.material];
        for (const material of materials) {
          if ("wireframe" in material) {
            (material as { wireframe: boolean }).wireframe = enabled;
          }
        }
      });
    },
    setHover(cell) {
      hoveredCell = cell;
      applyHover();
    },
    dispose() {
      disposeObject3D(root);
      root.clear();
    },
  };

  return surface;
}
