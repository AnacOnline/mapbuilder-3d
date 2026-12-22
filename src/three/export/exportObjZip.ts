import { strToU8, zipSync, type Zippable } from "fflate";
import {
  Matrix3,
  Mesh,
  Vector3,
  type BufferAttribute,
  type Object3D,
} from "three";
import type { TerrainData } from "../../terrain/types";
import { EXPORT_WATER_MTL_DISSOLVE } from "./buildExportScene";
import { buildTerrainAlbedoPng } from "./terrainTexture";

export interface ObjZipOptions {
  /** Lowercase filename stem used for files inside the archive. */
  baseName: string;
  /** Human-readable project name written as a comment in the OBJ header. */
  projectName?: string;
  /** Terrain field used to bake the terrain albedo texture, when included. */
  terrain: TerrainData | null;
}

interface MaterialPlan {
  materialName: string;
  role: "terrain" | "water" | "object";
  kd: [number, number, number];
}

interface MeshPlan {
  mesh: Mesh;
  objectName: string;
  material: MaterialPlan;
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 1e5) / 1e5;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

function safeIdentifier(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^A-Za-z0-9_.-]+/g, "_")
    .replace(/^[_-]+|[_-]+$/g, "");
  return cleaned || fallback;
}

/** Produce unique OBJ/MTL identifiers so repeated names never collide. */
function createNameAllocator(): (raw: string, fallback: string) => string {
  const used = new Map<string, number>();
  return (raw, fallback) => {
    const base = safeIdentifier(raw, fallback);
    const count = used.get(base) ?? 0;
    used.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  };
}

function isVisibleInTree(node: Object3D): boolean {
  let current: Object3D | null = node;
  while (current) {
    if (!current.visible) return false;
    current = current.parent;
  }
  return true;
}

function getAttribute(
  geometry: Mesh["geometry"],
  name: "position" | "normal" | "uv",
): BufferAttribute | undefined {
  return geometry.getAttribute(name) as BufferAttribute | undefined;
}

/** Collect visible meshes and give each a unique OBJ object + MTL material. */
function collectMeshPlans(root: Object3D): MeshPlan[] {
  const allocateObjectName = createNameAllocator();
  const allocateMaterialName = createNameAllocator();
  const plans: MeshPlan[] = [];

  root.traverse((node) => {
    if (!(node instanceof Mesh) || !isVisibleInTree(node)) return;
    const material = Array.isArray(node.material)
      ? node.material[0]
      : node.material;
    if (!material) return;

    const role =
      node.userData.exportRole === "terrain"
        ? "terrain"
        : node.userData.exportRole === "water"
          ? "water"
          : "object";

    const objectName = allocateObjectName(
      node.name,
      role === "terrain" ? "Terrain" : role === "water" ? "Water" : "Object",
    );
    const materialName = allocateMaterialName(
      `${role === "object" ? node.name : role} material`,
      `${role}_material`,
    );

    // MeshStandardMaterial keeps linear working-space colours; MTL Kd is
    // consumed in the same linear space by common importers (Blender, three).
    const kd: [number, number, number] =
      role === "terrain"
        ? [1, 1, 1]
        : [material.color.r, material.color.g, material.color.b];

    plans.push({
      mesh: node,
      objectName,
      material: { materialName, role, kd },
    });
  });

  return plans;
}

function writeMtl(plans: MeshPlan[], textureFileName: string): string {
  const lines: string[] = [
    "# Map Builder 3D material library",
    "# Import alongside the .obj file to keep colours and the terrain texture.",
    "",
  ];
  const written = new Set<string>();

  for (const { material } of plans) {
    if (written.has(material.materialName)) continue;
    written.add(material.materialName);
    const [r, g, b] = material.kd.map(formatNumber);
    lines.push(`newmtl ${material.materialName}`);

    if (material.role === "terrain") {
      lines.push("Ka 0.1 0.1 0.1");
      lines.push("Kd 1 1 1");
      lines.push("Ks 0.04 0.04 0.04");
      lines.push("Ns 10");
      lines.push("d 1");
      lines.push("illum 2");
      lines.push(`map_Kd ${textureFileName}`);
    } else if (material.role === "water") {
      lines.push("Ka 0.05 0.05 0.05");
      lines.push(`Kd ${r} ${g} ${b}`);
      lines.push("Ks 0.55 0.55 0.55");
      lines.push("Ns 90");
      lines.push(`d ${formatNumber(EXPORT_WATER_MTL_DISSOLVE)}`);
      lines.push("illum 2");
    } else {
      lines.push("Ka 0.08 0.08 0.08");
      lines.push(`Kd ${r} ${g} ${b}`);
      lines.push("Ks 0.08 0.08 0.08");
      lines.push("Ns 40");
      lines.push("d 1");
      lines.push("illum 2");
    }

    lines.push("");
  }

  return lines.join("\n");
}

/**
 * Serialize the export scene to Wavefront OBJ text.
 *
 * Coordinates are transformed by each mesh's world matrix and normals by its
 * normal matrix, so meshes export exactly where they sit in the viewport.
 * Faces are triangles written with global 1-based vertex/UV/normal indices.
 */
function writeObj(
  root: Object3D,
  plans: MeshPlan[],
  mtlFileName: string,
  projectName: string,
): string {
  root.updateMatrixWorld(true);
  const lines: string[] = [
    "# Map Builder 3D OBJ export",
    `# Project: ${projectName.replace(/[\r\n]+/g, " ")}`,
    `mtllib ${mtlFileName}`,
    "",
  ];

  const vertex = new Vector3();
  const normal = new Vector3();
  const normalMatrix = new Matrix3();
  let vertexOffset = 0;
  let uvOffset = 0;
  let normalOffset = 0;

  for (const { mesh, objectName, material } of plans) {
    const geometry = mesh.geometry;
    const position = getAttribute(geometry, "position");
    if (!position) continue;

    let normalAttribute = getAttribute(geometry, "normal");
    if (!normalAttribute) {
      geometry.computeVertexNormals();
      normalAttribute = getAttribute(geometry, "normal");
    }
    const uvAttribute = getAttribute(geometry, "uv");
    const index = geometry.getIndex();
    const indexCount = index ? index.count : position.count;

    lines.push(`o ${objectName}`);
    lines.push(`usemtl ${material.materialName}`);

    for (let i = 0; i < position.count; i++) {
      vertex.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      lines.push(
        `v ${formatNumber(vertex.x)} ${formatNumber(vertex.y)} ${formatNumber(vertex.z)}`,
      );
    }

    const hasUv = uvAttribute !== undefined;
    if (uvAttribute) {
      for (let i = 0; i < uvAttribute.count; i++) {
        lines.push(
          `vt ${formatNumber(uvAttribute.getX(i))} ${formatNumber(uvAttribute.getY(i))}`,
        );
      }
    }

    const hasNormals = normalAttribute !== undefined;
    if (normalAttribute) {
      normalMatrix.getNormalMatrix(mesh.matrixWorld);
      for (let i = 0; i < normalAttribute.count; i++) {
        normal
          .fromBufferAttribute(normalAttribute, i)
          .applyMatrix3(normalMatrix)
          .normalize();
        lines.push(
          `vn ${formatNumber(normal.x)} ${formatNumber(normal.y)} ${formatNumber(normal.z)}`,
        );
      }
    }

    for (let i = 0; i + 2 < indexCount; i += 3) {
      const corners: string[] = [];
      for (let k = 0; k < 3; k++) {
        const local = index ? index.getX(i + k) : i + k;
        const v = vertexOffset + local + 1;
        const vt = uvOffset + local + 1;
        const vn = normalOffset + local + 1;
        corners.push(
          hasUv && hasNormals
            ? `${v}/${vt}/${vn}`
            : hasNormals
              ? `${v}//${vn}`
              : hasUv
                ? `${v}/${vt}`
                : `${v}`,
        );
      }
      lines.push(`f ${corners.join(" ")}`);
    }

    lines.push("");
    vertexOffset += position.count;
    uvOffset += uvAttribute?.count ?? 0;
    normalOffset += normalAttribute?.count ?? 0;
  }

  return `${lines.join("\n")}\n`;
}

/**
 * Package the export scene as a self-contained ZIP:
 *
 *   <baseName>/<baseName>.obj
 *   <baseName>/<baseName>.mtl
 *   <baseName>/<baseName>_terrain.png   (when terrain is included)
 *
 * MTL references the texture by relative filename, so extracting the folder
 * anywhere keeps the material link intact.
 */
export function exportObjZip(
  root: Object3D,
  options: ObjZipOptions,
): Uint8Array {
  const { baseName, terrain } = options;
  const plans = collectMeshPlans(root);
  if (plans.length === 0) {
    throw new Error("There are no visible meshes to export.");
  }

  const hasTerrain = plans.some(
    (plan) => plan.material.role === "terrain",
  );
  const terrainTextureName = `${baseName}_terrain.png`;
  const needsTexture = hasTerrain && terrain !== null;
  const objText = writeObj(
    root,
    plans,
    `${baseName}.mtl`,
    options.projectName ?? baseName,
  );
  const mtlText = writeMtl(plans, terrainTextureName);

  const files: Zippable = {
    [`${baseName}/${baseName}.obj`]: strToU8(objText),
    [`${baseName}/${baseName}.mtl`]: strToU8(mtlText),
  };
  if (needsTexture && terrain) {
    files[`${baseName}/${terrainTextureName}`] = buildTerrainAlbedoPng(terrain);
  }

  return zipSync(files, { level: 6 });
}
