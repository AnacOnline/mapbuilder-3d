import {
  AxesHelper,
  GridHelper,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
} from "three";
import { disposeObject3D } from "../shared/disposeObject3D";
import { VIEWPORT_THEME } from "./theme";

export interface ViewportStageHelpers {
  root: Group;
  grid: GridHelper;
  axes: AxesHelper;
  dispose: () => void;
}

/**
 * Reference geometry under the scene: a matte ground plane that receives
 * light and shadows, a measured grid and the XYZ world axes.
 *
 * Concept: helpers (GridHelper, AxesHelper) are ordinary Object3D instances,
 * so the UI can show/hide them by flipping `.visible` — no rebuild needed.
 */
export function createStageHelpers(): ViewportStageHelpers {
  const root = new Group();
  root.name = "viewport-stage-helpers";

  // Matte ground: receives the key light and shadows so objects feel grounded.
  const groundGeometry = new PlaneGeometry(160, 160);
  const groundMaterial = new MeshStandardMaterial({
    color: VIEWPORT_THEME.ground,
    roughness: 0.96,
    metalness: 0,
  });
  const ground = new Mesh(groundGeometry, groundMaterial);
  ground.name = "stage-ground";
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.012;
  ground.receiveShadow = true;
  // Marked as a helper so viewport display toggles (wireframe) ignore it.
  ground.userData.isHelper = true;
  root.add(ground);

  // World grid: 40 x 40 units with 1-unit cells.
  const grid = new GridHelper(
    40,
    40,
    VIEWPORT_THEME.gridMajor,
    VIEWPORT_THEME.gridMinor,
  );
  grid.name = "stage-grid";
  grid.position.y = 0.002;
  const gridMaterials = Array.isArray(grid.material)
    ? grid.material
    : [grid.material];
  for (const material of gridMaterials) {
    material.transparent = true;
    material.opacity = 0.7;
    material.depthWrite = false;
  }
  root.add(grid);

  // XYZ axes at the origin (X = red, Y = up, Z = blue by default).
  const axes = new AxesHelper(2.6);
  axes.name = "stage-axes";
  axes.position.y = 0.004;
  axes.setColors(
    VIEWPORT_THEME.axisX,
    VIEWPORT_THEME.axisY,
    VIEWPORT_THEME.axisZ,
  );
  const axesMaterials = Array.isArray(axes.material)
    ? axes.material
    : [axes.material];
  for (const material of axesMaterials) {
    material.transparent = true;
    material.opacity = 0.9;
    material.depthWrite = false;
  }
  root.add(axes);

  return {
    root,
    grid,
    axes,
    dispose: () => {
      disposeObject3D(root);
      root.clear();
    },
  };
}
