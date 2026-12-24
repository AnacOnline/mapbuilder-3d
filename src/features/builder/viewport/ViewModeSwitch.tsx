import { Box, Map } from "lucide-react";
import { useBuilder, type BuilderViewMode } from "../../../state/builder";

const VIEW_OPTIONS: ReadonlyArray<{
  mode: BuilderViewMode;
  label: string;
  title: string;
  icon: typeof Box;
}> = [
  {
    mode: "3d",
    label: "3D",
    title: "3D viewport — orbit, place objects and paint on the ground",
    icon: Box,
  },
  {
    mode: "2d",
    label: "2D",
    title: "2D tile map — top-down paint editor",
    icon: Map,
  },
];

/**
 * Floating 3D / 2D switch shared by both stages. It sits at the top of the
 * viewport so the same control stays in the same place in both views.
 */
export function ViewModeSwitch() {
  const { state, dispatch } = useBuilder();

  return (
    <div className="view-switch" role="group" aria-label="View mode">
      {VIEW_OPTIONS.map((option) => {
        const Icon = option.icon;
        const isActive = state.viewMode === option.mode;

        return (
          <button
            key={option.mode}
            type="button"
            className={`view-switch__option${isActive ? " is-active" : ""}`}
            aria-pressed={isActive}
            title={option.title}
            onClick={() =>
              dispatch({ type: "set-view-mode", mode: option.mode })
            }
          >
            <Icon size={12} strokeWidth={2.2} aria-hidden="true" />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
