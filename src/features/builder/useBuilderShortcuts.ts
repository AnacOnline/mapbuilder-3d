import { useEffect } from "react";
import {
  createDuplicateObject,
  isObjectLocked,
  useBuilder,
  type WorldFacing,
} from "../../state/builder";
import { BUILDER_TOOLS } from "./tools";

/** WASD and the arrow keys map onto the four grid directions. */
const EXPLORE_MOVE_KEYS: Record<string, WorldFacing> = {
  w: "n",
  arrowup: "n",
  d: "e",
  arrowright: "e",
  s: "s",
  arrowdown: "s",
  a: "w",
  arrowleft: "w",
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;

  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/**
 * Global editor shortcuts. Mounted once by the workspace so every panel shares
 * the same bindings; inputs keep their native typing and arrow-key behaviour.
 * While an Explore run is active the keyboard belongs to the explorer instead
 * of the editing tools.
 */
export function useBuilderShortcuts(): void {
  const { state, dispatch } = useBuilder();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;

      const key = event.key.toLowerCase();

      // Explore mode: steer the active explorer and keep tool shortcuts out.
      if (state.world.explore) {
        if (event.ctrlKey || event.metaKey || event.altKey) return;

        const direction = EXPLORE_MOVE_KEYS[key];
        if (direction) {
          event.preventDefault();
          dispatch({ type: "explore-move", direction });
          return;
        }

        if (event.repeat) return;

        if (key === "tab") {
          event.preventDefault();
          dispatch({
            type: "explore-switch",
            direction: event.shiftKey ? -1 : 1,
          });
          return;
        }

        if (key === "r") {
          event.preventDefault();
          dispatch({ type: "explore-reset" });
          return;
        }

        if (key === "escape") {
          event.preventDefault();
          dispatch({ type: "set-exploring", enabled: false });
          return;
        }

        // Swallow remaining printable keys (tool letters, space…) so nothing
        // switches tools or scrolls the page mid-run.
        if (key.length === 1) event.preventDefault();
        return;
      }

      if (event.repeat) return;

      const primaryModifier =
        (event.ctrlKey || event.metaKey) && !event.altKey;

      if (primaryModifier && key === "z") {
        event.preventDefault();
        // Ctrl/Cmd+Shift+Z redoes; Ctrl/Cmd+Z steps back.
        dispatch({ type: event.shiftKey ? "redo" : "undo" });
        return;
      }

      if (primaryModifier && key === "y") {
        event.preventDefault();
        dispatch({ type: "redo" });
        return;
      }

      if (primaryModifier && key === "d") {
        const selected = state.objects.find(
          (object) => object.id === state.selectedId,
        );
        if (!selected) return;

        event.preventDefault();
        // Locked elements (or elements in a locked layer) are refused by the
        // reducer too; bailing here keeps the shortcut from looking active.
        if (isObjectLocked(selected, state.layers)) return;
        dispatch({
          type: "add-object",
          object: createDuplicateObject(selected, state.objects),
        });
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (key === "delete" || key === "backspace") {
        const selected = state.objects.find(
          (object) => object.id === state.selectedId,
        );
        if (!selected) return;
        event.preventDefault();
        if (isObjectLocked(selected, state.layers)) return;
        dispatch({ type: "remove-object", id: selected.id });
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
        } else if (state.selectedId || state.selectedLayerId) {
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
