import { Camera, Sun } from "lucide-react";
import { useBuilder } from "../../../state/builder";
import { getToolById } from "../../builder/tools";

/**
 * Temporary stage for the editor. Replaced by the Three.js canvas host in the
 * next iteration; the surrounding shell and state stay untouched.
 */
export function ViewportStage() {
  const { state } = useBuilder();
  const activeTool = getToolById(state.activeTool);
  const ToolIcon = activeTool.icon;

  return (
    <section className="viewport-stage" aria-label="3D viewport">
      <div className="viewport-stage__grid" aria-hidden="true" />

      <div className="viewport-stage__overlay viewport-stage__overlay--tl">
        <Camera size={12} aria-hidden="true" />
        User perspective
      </div>
      <div className="viewport-stage__overlay viewport-stage__overlay--tr">
        <Sun size={12} aria-hidden="true" />
        Studio light
      </div>

      <div className="viewport-stage__center">
        <span className="viewport-stage__badge">
          <ToolIcon size={14} aria-hidden="true" />
          {activeTool.label}
        </span>
        <h2 className="viewport-stage__title">Viewport stage</h2>
        <p className="viewport-stage__text">
          The Three.js scene plugs in here next: orbit camera, ground grid and
          your first planes.
        </p>
      </div>
    </section>
  );
}
