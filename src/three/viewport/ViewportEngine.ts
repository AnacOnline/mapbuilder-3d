import {
  Box3,
  BoxHelper,
  Color,
  Fog,
  MathUtils,
  Mesh,
  Scene,
  type Object3D,
  type PerspectiveCamera,
} from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type {
  TransformControls,
  TransformControlsMode,
} from "three/examples/jsm/controls/TransformControls.js";
import type { TerrainData } from "../../terrain/types";
import type { BuilderTool, SceneObject } from "../../state/builder";
import { createTransformGizmo } from "../interaction/createTransformGizmo";
import {
  pickGroundPoint,
  pickObjectId,
  type GroundPoint,
} from "../interaction/pickInScene";
import {
  createObjectMesh,
  type SceneObjectMesh,
} from "../objects/createObjectMesh";
import { updateObjectMesh } from "../objects/updateObjectMesh";
import { disposeObject3D } from "../shared/disposeObject3D";
import {
  createTerrainSurface,
  type TerrainSurface,
} from "../terrain/createTerrainSurface";
import { createViewportCamera } from "./createCamera";
import { createViewportControls } from "./createControls";
import { createViewportLighting, type ViewportLighting } from "./createLighting";
import { createViewportRenderer } from "./createRenderer";
import {
  createStageHelpers,
  type ViewportStageHelpers,
} from "./createStageHelpers";
import { VIEWPORT_THEME } from "./theme";

export interface ObjectTransformSnapshot {
  position: SceneObject["position"];
  rotation: SceneObject["rotation"];
  scale: SceneObject["scale"];
}

export interface ViewportCallbacks {
  /** Fired when a viewport click selects an object (or clears selection). */
  onSelect: (objectId: string | null) => void;
  /** Fired once a gizmo drag ends, with the final transform. */
  onTransformCommit: (objectId: string, transform: ObjectTransformSnapshot) => void;
  /** Fired when the shape or plane tool clicks the ground. */
  onPlace: (point: GroundPoint) => void;
}

const GIZMO_MODES: Partial<Record<BuilderTool, TransformControlsMode>> = {
  move: "translate",
  rotate: "rotate",
  scale: "scale",
};

const CLICK_TOLERANCE_PX = 5;
const MIN_SCALE = 0.05;

function round(value: number, decimals = 3): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Facade around the Three.js pieces used by the editor viewport.
 *
 * React stays the source of truth: `syncScene` reconciles meshes from plain
 * scene objects, while gizmo and placement gestures report back through the
 * callbacks supplied by the React host.
 */
export class ViewportEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: ViewportCallbacks;
  private readonly scene: Scene;
  private readonly camera: PerspectiveCamera;
  private readonly renderer: ReturnType<typeof createViewportRenderer>;
  private readonly controls: OrbitControls;
  private readonly transformControls: TransformControls;
  private readonly transformHelper: Object3D;
  private readonly lighting: ViewportLighting;
  private readonly stage: ViewportStageHelpers;
  private readonly resizeObserver: ResizeObserver;

  private readonly objectMeshes = new Map<string, SceneObjectMesh>();
  private readonly bounds = new Box3();
  private selectionBox: BoxHelper | null = null;
  private terrain: TerrainSurface | null = null;

  private activeTool: BuilderTool = "select";
  private selectedId: string | null = null;
  private wireframeEnabled = false;
  private pointerDown: { x: number; y: number } | null = null;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: ViewportCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    // Scene = the root of everything Three.js renders (meshes, lights, helpers).
    this.scene = new Scene();
    this.scene.name = "mapbuilder-viewport";
    this.scene.background = new Color(VIEWPORT_THEME.background);
    // Fog fades distant helpers into the background for a soft horizon.
    this.scene.fog = new Fog(VIEWPORT_THEME.background, 34, 82);

    const { width, height } = this.measure();
    this.camera = createViewportCamera(width / height);
    this.renderer = createViewportRenderer(container, width, height);
    this.controls = createViewportControls(this.camera, this.renderer.domElement);
    this.lighting = createViewportLighting();
    this.stage = createStageHelpers();

    this.scene.add(this.lighting.root, this.stage.root);

    // Transform gizmo lives above the scene objects and starts detached.
    this.transformControls = createTransformGizmo(
      this.camera,
      this.renderer.domElement,
    );
    this.transformHelper = this.transformControls.getHelper();
    this.transformHelper.visible = false;
    this.transformControls.addEventListener(
      "dragging-changed",
      this.handleGizmoDraggingChanged,
    );
    this.scene.add(this.transformHelper);

    const canvas = this.renderer.domElement;
    canvas.addEventListener("pointerdown", this.handlePointerDown);
    canvas.addEventListener("pointerup", this.handlePointerUp);

    // ResizeObserver reacts to panel toggles and window resizes alike.
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // setAnimationLoop uses requestAnimationFrame and pauses in hidden tabs.
    this.renderer.setAnimationLoop(() => this.renderFrame());
  }

  /* ------------------------------------------------------------------------
     Public API used by the React viewport host
     ------------------------------------------------------------------------ */

  /**
   * Reconcile the Three.js meshes with the scene objects in React state.
   * New objects are built, existing ones are patched in place and removed
   * objects release their GPU resources.
   */
  syncScene(
    objects: readonly SceneObject[],
    selectedId: string | null,
  ): void {
    const activeIds = new Set<string>();

    for (const object of objects) {
      activeIds.add(object.id);
      let mesh = this.objectMeshes.get(object.id);

      if (!mesh) {
        mesh = createObjectMesh(object, this.wireframeEnabled);
        this.objectMeshes.set(object.id, mesh);
        this.scene.add(mesh);
      } else {
        const isDraggedObject =
          this.transformControls.dragging &&
          this.transformControls.object === mesh;
        updateObjectMesh(mesh, object, this.wireframeEnabled, isDraggedObject);
      }
    }

    for (const [id, mesh] of this.objectMeshes) {
      if (activeIds.has(id)) continue;

      if (this.transformControls.object === mesh) {
        this.transformControls.detach();
      }
      this.scene.remove(mesh);
      disposeObject3D(mesh);
      this.objectMeshes.delete(id);
    }

    this.selectedId = selectedId;
    this.refreshSelectionBox();
    this.updateTransformControls();
  }

  /**
   * Mirror the builder's terrain slice onto the scene. The heightfield mesh is
   * built once and rebuilt in place when a new worker result lands; disabling
   * the layer simply hides it so re-enabling is instant.
   */
  syncTerrain(data: TerrainData | null, enabled: boolean): void {
    if (!data) {
      this.disposeTerrain();
      return;
    }

    if (!this.terrain) {
      this.terrain = createTerrainSurface(data);
      this.terrain.setWireframe(this.wireframeEnabled);
      this.terrain.root.visible = enabled;
      this.scene.add(this.terrain.root);
      return;
    }

    this.terrain.root.visible = enabled;
    this.terrain.update(data);
  }

  /** Switch tool: toggles the gizmo mode and what a canvas click does. */
  setActiveTool(tool: BuilderTool): void {
    this.activeTool = tool;
    this.updateTransformControls();
  }

  /** Show or hide the ground grid without rebuilding the scene. */
  setGridVisible(visible: boolean): void {
    this.stage.grid.visible = visible;
  }

  /** Show or hide the world-axis helper. */
  setAxesVisible(visible: boolean): void {
    this.stage.axes.visible = visible;
  }

  /** Toggle wireframe rendering on scene objects and terrain (helpers untouched). */
  setWireframe(enabled: boolean): void {
    this.wireframeEnabled = enabled;
    for (const mesh of this.objectMeshes.values()) {
      mesh.material.wireframe = enabled;
    }
    this.terrain?.setWireframe(enabled);
  }

  /** Stop the loop and free every GPU resource and DOM node. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    const canvas = this.renderer.domElement;
    this.renderer.setAnimationLoop(null);
    canvas.removeEventListener("pointerdown", this.handlePointerDown);
    canvas.removeEventListener("pointerup", this.handlePointerUp);
    this.resizeObserver.disconnect();

    this.transformControls.removeEventListener(
      "dragging-changed",
      this.handleGizmoDraggingChanged,
    );
    this.transformControls.detach();
    this.transformControls.dispose();
    this.controls.dispose();

    this.disposeSelectionBox();
    this.disposeTerrain();

    for (const mesh of this.objectMeshes.values()) {
      this.scene.remove(mesh);
      disposeObject3D(mesh);
    }
    this.objectMeshes.clear();

    this.scene.remove(this.lighting.root, this.stage.root, this.transformHelper);
    this.stage.dispose();
    this.lighting.dispose();
    this.scene.clear();

    this.renderer.dispose();
    canvas.remove();
  }

  /* ------------------------------------------------------------------------
     Selection, gizmo and pointer interaction
     ------------------------------------------------------------------------ */

  private readonly handleGizmoDraggingChanged = (event: {
    value: unknown;
  }): void => {
    const dragging = event.value === true;

    // OrbitControls and the gizmo both use left-drag; only one may listen.
    this.controls.enabled = !dragging;

    if (!dragging) {
      this.commitTransformFromGizmo();
    }
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;

    // TransformControls (constructed before these listeners) sets `dragging` or
    // `axis` when the press lands on a gizmo handle. That gesture belongs to
    // the gizmo and must not be mistaken for a select or place click.
    if (this.transformControls.dragging || this.transformControls.axis !== null) {
      this.pointerDown = null;
      return;
    }

    this.pointerDown = { x: event.clientX, y: event.clientY };
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    const start = this.pointerDown;
    this.pointerDown = null;
    if (!start || event.button !== 0) return;

    const distance = Math.hypot(
      event.clientX - start.x,
      event.clientY - start.y,
    );
    // A drag orbits the camera; only a still click selects or places.
    if (distance > CLICK_TOLERANCE_PX) return;

    this.handleCanvasClick(event);
  };

  private handleCanvasClick(event: PointerEvent): void {
    const canvas = this.renderer.domElement;

    if (this.activeTool === "plane" || this.activeTool === "shape") {
      const terrainMesh = this.terrain?.root.visible ? this.terrain.mesh : null;
      const point = pickGroundPoint(this.camera, canvas, event, terrainMesh);
      if (point) this.callbacks.onPlace(point);
      return;
    }

    // Select, the gizmo tools and extrude all pick objects; clicks on empty
    // space (or the sky) clear the current selection.
    const visibleMeshes = Array.from(this.objectMeshes.values()).filter(
      (mesh) => mesh.visible,
    );
    const objectId = pickObjectId(this.camera, canvas, visibleMeshes, event);
    this.callbacks.onSelect(objectId);
  }

  private commitTransformFromGizmo(): void {
    const object = this.transformControls.object;
    if (!(object instanceof Mesh)) return;

    const objectId = object.userData.objectId;
    if (typeof objectId !== "string") return;

    // Keep scales positive and finite even if dragged past zero.
    object.scale.set(
      Math.max(MIN_SCALE, Math.abs(object.scale.x)),
      Math.max(MIN_SCALE, Math.abs(object.scale.y)),
      Math.max(MIN_SCALE, Math.abs(object.scale.z)),
    );

    // Lift translated/rotated shapes so their bounds stay on or above ground.
    object.updateMatrixWorld(true);
    this.bounds.setFromObject(object);
    if (this.bounds.min.y < 0) {
      object.position.y -= this.bounds.min.y;
    }

    this.callbacks.onTransformCommit(objectId, {
      position: {
        x: round(object.position.x),
        y: round(object.position.y),
        z: round(object.position.z),
      },
      rotation: {
        x: round(MathUtils.radToDeg(object.rotation.x), 1),
        y: round(MathUtils.radToDeg(object.rotation.y), 1),
        z: round(MathUtils.radToDeg(object.rotation.z), 1),
      },
      scale: {
        x: round(object.scale.x),
        y: round(object.scale.y),
        z: round(object.scale.z),
      },
    });
  }

  private updateTransformControls(): void {
    const mode = GIZMO_MODES[this.activeTool];
    const mesh = this.selectedId
      ? this.objectMeshes.get(this.selectedId)
      : undefined;
    const target = mode && mesh && mesh.visible ? mesh : null;

    if (!mode || !target) {
      if (this.transformControls.object) {
        this.transformControls.detach();
      }
      return;
    }

    if (this.transformControls.object !== target) {
      this.transformControls.attach(target);
    }
    this.transformControls.setMode(mode);
  }

  private refreshSelectionBox(): void {
    const mesh = this.selectedId
      ? this.objectMeshes.get(this.selectedId)
      : undefined;
    const target = mesh && mesh.visible ? mesh : null;

    if (this.selectionBox && this.selectionBox.object === target) return;

    this.disposeSelectionBox();
    if (!target) return;

    const helper = new BoxHelper(target, VIEWPORT_THEME.selection);
    helper.material.depthTest = false;
    helper.material.transparent = true;
    helper.material.opacity = 0.95;
    helper.renderOrder = 5;
    helper.userData.isHelper = true;

    this.selectionBox = helper;
    this.scene.add(helper);
  }

  private disposeSelectionBox(): void {
    if (!this.selectionBox) return;

    this.scene.remove(this.selectionBox);
    disposeObject3D(this.selectionBox);
    this.selectionBox = null;
  }

  private disposeTerrain(): void {
    if (!this.terrain) return;

    this.scene.remove(this.terrain.root);
    this.terrain.dispose();
    this.terrain = null;
  }

  /* ------------------------------------------------------------------------
     Frame loop and sizing
     ------------------------------------------------------------------------ */

  private renderFrame(): void {
    // Damping needs controls.update() on every frame.
    this.controls.update();
    // Keep the selection outline glued to the mesh during gizmo drags.
    this.selectionBox?.update();
    this.renderer.render(this.scene, this.camera);
  }

  private handleResize(): void {
    if (this.disposed) return;

    const { width, height } = this.measure();
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
  }

  private measure(): { width: number; height: number } {
    return {
      width: Math.max(this.container.clientWidth, 1),
      height: Math.max(this.container.clientHeight, 1),
    };
  }
}

/** Convenience factory used by the React viewport component. */
export function createViewportEngine(
  container: HTMLElement,
  callbacks: ViewportCallbacks,
): ViewportEngine {
  return new ViewportEngine(container, callbacks);
}
