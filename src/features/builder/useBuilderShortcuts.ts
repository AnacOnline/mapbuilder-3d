import { useEffect } from "react";
import { createDuplicateObject, useBuilder } from "../../state/builder";
import { BUILDER_TOOLS } from "./tools";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;

  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/**
 * Global editor shortcuts. Mounted once by the workspace so every panel shares
 * the same bindings; inputs keep their native typing and arrow-key behaviour.
 */
export function useBuilderShortcuts(): void {
  const { state, dispatch } = useBuilder();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || isTypingTarget(event.target)) return;

      const key = event.key.toLowerCase();

      if ((event.ctrlKey || event.metaKey) && !event.altKey && key === "d") {
        const selected = state.objects.find(
          (object) => object.id === state.selectedId,
        );
        if (!selected) return;

        event.preventDefault();
        dispatch({
          type: "add-object",
          object: createDuplicateObject(selected, state.objects),
        });
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (key === "delete" || key === "backspace") {
        if (!state.selectedId) return;
        event.preventDefault();
        dispatch({ type: "remove-object", id: state.selectedId });
        return;
      }

      if (key === "escape") {
        // In 2D the Tiles tool is the only gesture, so Esc leaves it alone.
        if (
          state.viewMode === "3d" &&
          (state.activeTool === "plane" ||
            state.activeTool === "shape" ||
            state.activeTool === "extrude" ||
            state.activeTool === "paint")
        ) {
          dispatch({ type: "set-tool", tool: "select" });
        } else if (state.selectedId) {
          dispatch({ type: "select-object", id: null });
        }
        return;
      }

      const tool = BUILDER_TOOLS.find(
        (candidate) => candidate.shortcut.toLowerCase() === key,
      );
      if (tool) {
        event.preventDefault();
        dispatch({ type: "set-tool", tool: tool.id });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [state, dispatch]);
}
