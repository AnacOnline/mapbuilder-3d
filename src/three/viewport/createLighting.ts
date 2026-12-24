import {
  DirectionalLight,
  Group,
  HemisphereLight,
  type Light,
} from "three";
import { VIEWPORT_THEME } from "./theme";

export interface ViewportLighting {
  /** Group added to the scene so all lights can be removed together. */
  root: Group;
  /** Main light; exposed for future shadow or time-of-day controls. */
  keyLight: Pick<DirectionalLight, "position" | "target" | "shadow" | "intensity">;
  /** Free GPU resources owned by the lights. */
  dispose: () => void;
}

/**
 * Lighting rig: a soft sky/ground fill, a warm key light that casts shadows
 * and a cool rim light that separates shapes from the background.
 *
 * Concept: materials are lit in the fragment shader. Without lights,
 * MeshStandardMaterial surfaces render almost black.
 */
export function createViewportLighting(): ViewportLighting {
  const root = new Group();
  const lights: Light[] = [];

  const hemisphere = new HemisphereLight(
    VIEWPORT_THEME.skyLight,
    VIEWPORT_THEME.groundLight,
    1.35,
  );
  root.add(hemisphere);
  lights.push(hemisphere);

  const keyLight = new DirectionalLight(VIEWPORT_THEME.keyLight, 2.8);
  keyLight.position.set(9, 15, 7);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 70;
  keyLight.shadow.camera.left = -20;
  keyLight.shadow.camera.right = 20;
  keyLight.shadow.camera.top = 20;
  keyLight.shadow.camera.bottom = -20;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.02;
  root.add(keyLight);
  lights.push(keyLight);

  const rimLight = new DirectionalLight(VIEWPORT_THEME.rimLight, 1.1);
  rimLight.position.set(-11, 7, -10);
  root.add(rimLight);
  lights.push(rimLight);

  return {
    root,
    keyLight,
    dispose: () => {
      for (const light of lights) {
        light.dispose();
      }
      root.clear();
    },
  };
}
