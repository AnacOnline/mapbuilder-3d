import {
  ACESFilmicToneMapping,
  PCFShadowMap,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";
import { VIEWPORT_THEME } from "./theme";

/**
 * Renderer = the object that owns the WebGL context and paints the scene onto
 * an HTML canvas. It is created once and kept for the lifetime of the viewport.
 */
export function createViewportRenderer(
  container: HTMLElement,
  width: number,
  height: number,
): WebGLRenderer {
  const renderer = new WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });

  // Retina screens look crisp when we render at device resolution, capped at 2x
  // so large 4K displays stay smooth.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);

  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setClearColor(VIEWPORT_THEME.background, 1);

  const canvas = renderer.domElement;
  canvas.className = "viewport-canvas";
  canvas.setAttribute(
    "aria-label",
    "Interactive 3D viewport. Drag to orbit, right-drag to pan, scroll to zoom.",
  );
  container.appendChild(canvas);

  return renderer;
}
