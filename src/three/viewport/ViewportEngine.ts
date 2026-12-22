import { Color, Fog, Mesh, Scene, type Material } from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createViewportCamera } from "./createCamera";
import { createViewportControls } from "./createControls";
import { createViewportLighting, type ViewportLighting } from "./createLighting";
import { createViewportRenderer } from "./createRenderer";
import { createStageHelpers, type ViewportStageHelpers } from "./createStageHelpers";
import { VIEWPORT_THEME } from "./theme";

/**
 * Facade around the Three.js pieces used by the editor viewport.
 *
 * UI components never touch Three.js directly: they create one engine for a
 * DOM container and call small setters such as `setGridVisible`. This keeps
 * React concerns (state, effects, JSX) and rendering concerns separated.
 */
export class ViewportEngine {
  private readonly container: HTMLElement;
  private readonly scene: Scene;
  private readonly camera: ReturnType<typeof createViewportCamera>;
  private readonly renderer: ReturnType<typeof createViewportRenderer>;
  private readonly controls: OrbitControls;
  private readonly lighting: ViewportLighting;
  private readonly stage: ViewportStageHelpers;
  private readonly resizeObserver: ResizeObserver;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;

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

    // ResizeObserver reacts to panel toggles and window resizes alike.
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // setAnimationLoop uses requestAnimationFrame and pauses in hidden tabs.
    this.renderer.setAnimationLoop(() => this.renderFrame());
  }

  /** Show or hide the ground grid without rebuilding the scene. */
  setGridVisible(visible: boolean): void {
    this.stage.grid.visible = visible;
  }

  /** Show or hide the world-axis helper. */
  setAxesVisible(visible: boolean): void {
    this.stage.axes.visible = visible;
  }

  /**
   * Toggle wireframe rendering on user objects. Reference helpers (ground,
   * grid, axes) are skipped because they are authored by the stage itself.
   */
  setWireframe(enabled: boolean): void {
    this.scene.traverse((object) => {
      if (!(object instanceof Mesh) || object.userData.isHelper) return;

      const materials: Material[] = Array.isArray(object.material)
        ? object.material
        : [object.material];

      for (const material of materials) {
        if ("wireframe" in material) {
          (material as Material & { wireframe: boolean }).wireframe = enabled;
        }
      }
    });
  }

  /** Stop the loop and free every GPU resource and DOM node. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.controls.dispose();

    this.scene.remove(this.lighting.root, this.stage.root);
    this.stage.dispose();
    this.lighting.dispose();
    this.scene.clear();

    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private renderFrame(): void {
    // Damping needs controls.update() on every frame.
    this.controls.update();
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
export function createViewportEngine(container: HTMLElement): ViewportEngine {
  return new ViewportEngine(container);
}
