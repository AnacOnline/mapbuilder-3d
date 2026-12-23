import {
  BoxGeometry,
  ConeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";
import {
  WORLD_TILE_DEFINITIONS,
  cellIndex,
  cellToWorld,
  type WorldCell,
  type WorldMapData,
  type WorldTileKind,
} from "../../world";

/** Tile bottoms sit just above the stage ground plane to avoid z-fighting. */
export const WORLD_BASE_Y = 0.006;

export interface WorldTileGroupOptions {
  /** Use InstancedMesh per part (viewport). Export uses individual meshes. */
  instanced?: boolean;
  wireframe?: boolean;
}

const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);
const DOOR_COLOR = "#3a2a23";
const WINDOW_COLOR = "#a7d7d2";

function composeMatrix(
  x: number,
  y: number,
  z: number,
  rotationY = 0,
): Matrix4 {
  const quaternion = new Quaternion();
  if (rotationY !== 0) quaternion.setFromAxisAngle(UP, rotationY);
  return new Matrix4().compose(new Vector3(x, y, z), quaternion, ONE);
}

function createMaterial(
  color: string,
  wireframe: boolean,
  options: {
    roughness?: number;
    metalness?: number;
    emissiveIntensity?: number;
  } = {},
): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    roughness: options.roughness ?? 0.88,
    metalness: options.metalness ?? 0,
    emissive: options.emissiveIntensity ? color : "#000000",
    emissiveIntensity: options.emissiveIntensity ?? 0,
    wireframe,
  });
}

interface BatchOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
}

/**
 * Add one repeated part (slab, wall cap, gate post, roof…) to the group.
 * In viewport mode all copies live in one InstancedMesh; in export mode the
 * same instances become ordinary meshes sharing geometry and material so the
 * GLTF and OBJ writers can walk them.
 */
function addBatch(
  parent: Group,
  name: string,
  geometry: BufferGeometry,
  material: Material,
  matrices: Matrix4[],
  instanced: boolean,
  options: BatchOptions = {},
): void {
  if (matrices.length === 0) {
    geometry.dispose();
    material.dispose();
    return;
  }

  const castShadow = options.castShadow ?? true;
  const receiveShadow = options.receiveShadow ?? true;

  if (instanced) {
    const mesh = new InstancedMesh(geometry, material, matrices.length);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    for (let index = 0; index < matrices.length; index++) {
      mesh.setMatrixAt(index, matrices[index]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    parent.add(mesh);
    return;
  }

  for (const matrix of matrices) {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.applyMatrix4(matrix);
    parent.add(mesh);
  }
}

type CellPositions = Record<WorldTileKind, Array<{ x: number; z: number }>>;

function collectPositions(data: WorldMapData): CellPositions {
  const positions: CellPositions = {
    void: [],
    floor: [],
    grass: [],
    road: [],
    wall: [],
    entry: [],
    exit: [],
    house: [],
  };
  const { gridSize, cells } = data;

  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      const kind = cells[cellIndex(gridSize, col, row)];
      if (!kind || kind === "void") continue;
      const point = cellToWorld(gridSize, col, row);
      positions[kind].push(point);
    }
  }

  return positions;
}

/**
 * Build every visual tile part for a world snapshot.
 *
 * Layout is intentionally data-driven: slabs, walls, gates and houses are
 * assembled from simple primitives positioned at cell centres. Keeping this
 * pure (no React, no scene globals) lets the viewport, GLB/OBJ export and
 * future previews reuse exactly the same geometry.
 */
export function buildWorldTileGroup(
  data: WorldMapData,
  options: WorldTileGroupOptions = {},
): Group {
  const instanced = options.instanced ?? true;
  const wireframe = options.wireframe ?? false;
  const root = new Group();
  root.name = "world-tiles";

  const positions = collectPositions(data);
  const at = (kind: WorldTileKind, y: number, offsetX = 0, offsetZ = 0) =>
    positions[kind].map((cell) =>
      composeMatrix(cell.x + offsetX, y, cell.z + offsetZ),
    );

  /* Walkable slabs ------------------------------------------------------- */

  const floorDef = WORLD_TILE_DEFINITIONS.floor;
  addBatch(
    root,
    "world-floor",
    new BoxGeometry(0.93, 0.12, 0.93),
    createMaterial(floorDef.color, wireframe, { roughness: 0.92 }),
    at("floor", WORLD_BASE_Y + 0.06),
    instanced,
  );

  const grassDef = WORLD_TILE_DEFINITIONS.grass;
  addBatch(
    root,
    "world-grass",
    new BoxGeometry(0.96, 0.09, 0.96),
    createMaterial(grassDef.color, wireframe, { roughness: 0.98 }),
    at("grass", WORLD_BASE_Y + 0.045),
    instanced,
  );

  const roadDef = WORLD_TILE_DEFINITIONS.road;
  addBatch(
    root,
    "world-road",
    new BoxGeometry(0.96, 0.07, 0.96),
    createMaterial(roadDef.color, wireframe, { roughness: 0.95 }),
    at("road", WORLD_BASE_Y + 0.035),
    instanced,
  );

  /* Walls ---------------------------------------------------------------- */

  const wallDef = WORLD_TILE_DEFINITIONS.wall;
  addBatch(
    root,
    "world-wall",
    new BoxGeometry(0.9, 1.7, 0.9),
    createMaterial(wallDef.color, wireframe, { roughness: 0.86 }),
    at("wall", WORLD_BASE_Y + 0.85),
    instanced,
  );
  addBatch(
    root,
    "world-wall-cap",
    new BoxGeometry(0.96, 0.1, 0.96),
    createMaterial(wallDef.accentColor, wireframe, { roughness: 0.8 }),
    at("wall", WORLD_BASE_Y + 1.75),
    instanced,
  );

  /* Entry and exit gates -------------------------------------------------- */

  const addGate = (kind: "entry" | "exit") => {
    const definition = WORLD_TILE_DEFINITIONS[kind];
    const cells = positions[kind];

    addBatch(
      root,
      `world-${kind}-pad`,
      new BoxGeometry(0.88, 0.06, 0.88),
      createMaterial(definition.edgeColor, wireframe, { roughness: 0.82 }),
      cells.map((cell) => composeMatrix(cell.x, WORLD_BASE_Y + 0.03, cell.z)),
      instanced,
    );

    const frameMaterial = createMaterial(definition.color, wireframe, {
      roughness: 0.48,
      metalness: 0.08,
      emissiveIntensity: 0.2,
    });
    const postGeometry = new BoxGeometry(0.13, 1.28, 0.13);
    const postMatrices: Matrix4[] = [];
    for (const cell of cells) {
      postMatrices.push(
        composeMatrix(cell.x - 0.34, WORLD_BASE_Y + 0.64, cell.z),
        composeMatrix(cell.x + 0.34, WORLD_BASE_Y + 0.64, cell.z),
      );
    }
    addBatch(
      root,
      `world-${kind}-posts`,
      postGeometry,
      frameMaterial,
      postMatrices,
      instanced,
    );

    addBatch(
      root,
      `world-${kind}-lintel`,
      new BoxGeometry(0.82, 0.16, 0.2),
      createMaterial(definition.color, wireframe, {
        roughness: 0.48,
        metalness: 0.08,
        emissiveIntensity: 0.2,
      }),
      cells.map((cell) =>
        composeMatrix(cell.x, WORLD_BASE_Y + 1.34, cell.z),
      ),
      instanced,
    );

    addBatch(
      root,
      `world-${kind}-light`,
      new BoxGeometry(0.4, 0.05, 0.24),
      createMaterial(definition.accentColor, wireframe, {
        emissiveIntensity: 0.55,
        roughness: 0.35,
      }),
      cells.map((cell) =>
        composeMatrix(cell.x, WORLD_BASE_Y + 1.445, cell.z),
      ),
      instanced,
      { castShadow: false },
    );
  };
  addGate("entry");
  addGate("exit");

  /* Houses ---------------------------------------------------------------- */

  const houseDef = WORLD_TILE_DEFINITIONS.house;
  addBatch(
    root,
    "world-house-body",
    new BoxGeometry(0.72, 0.7, 0.72),
    createMaterial(houseDef.accentColor, wireframe, { roughness: 0.84 }),
    at("house", WORLD_BASE_Y + 0.35),
    instanced,
  );
  addBatch(
    root,
    "world-house-roof",
    new ConeGeometry(0.64, 0.52, 4),
    createMaterial(houseDef.color, wireframe, { roughness: 0.76 }),
    positions.house.map((cell) =>
      composeMatrix(cell.x, WORLD_BASE_Y + 0.96, cell.z, Math.PI / 4),
    ),
    instanced,
  );
  addBatch(
    root,
    "world-house-door",
    new BoxGeometry(0.2, 0.32, 0.05),
    createMaterial(DOOR_COLOR, wireframe, { roughness: 0.7 }),
    positions.house.map((cell) =>
      composeMatrix(cell.x, WORLD_BASE_Y + 0.16, cell.z + 0.37),
    ),
    instanced,
    { castShadow: false },
  );
  const windowGeometry = new BoxGeometry(0.14, 0.15, 0.04);
  const windowMaterial = createMaterial(WINDOW_COLOR, wireframe, {
    roughness: 0.3,
    metalness: 0.12,
    emissiveIntensity: 0.18,
  });
  const windowMatrices: Matrix4[] = [];
  for (const cell of positions.house) {
    windowMatrices.push(
      composeMatrix(cell.x - 0.2, WORLD_BASE_Y + 0.5, cell.z + 0.37),
      composeMatrix(cell.x + 0.2, WORLD_BASE_Y + 0.5, cell.z + 0.37),
    );
  }
  addBatch(
    root,
    "world-house-windows",
    windowGeometry,
    windowMaterial,
    windowMatrices,
    instanced,
    { castShadow: false },
  );

  return root;
}

/** True when a snapshot contains at least one non-void tile. */
export function hasWorldTiles(data: WorldMapData): boolean {
  return data.cells.some((kind) => kind !== "void");
}

/** Cell coordinate helper re-exported for hover highlighting. */
export function getHoverPosition(
  data: WorldMapData,
  cell: WorldCell,
): { x: number; z: number } {
  return cellToWorld(data.gridSize, cell.col, cell.row);
}
