import { useEffect, useMemo, useReducer, useRef, type ReactNode } from "react";
import { BuilderContext } from "./BuilderContext";
import { builderHistoryReducer } from "./historyReducer";
import {
  SESSION_AUTOSAVE_DELAY_MS,
  createInitialBuilderStateWithSession,
  flushBuilderSession,
  saveBuilderSession,
} from "./sessionStorage";

interface BuilderProviderProps {
  children: ReactNode;
}

/**
 * Provides the history-aware builder reducer to every editor component below
 * it. The draft, its undo timeline and workspace preferences are mirrored to
 * localStorage after each quiet period, flushed synchronously when the page is
 * hidden, and restored before the first render when a valid session exists.
 */
export function BuilderProvider({ children }: BuilderProviderProps) {
  const [state, dispatch] = useReducer(
    builderHistoryReducer,
    undefined,
    createInitialBuilderStateWithSession,
  );
  // Latest state for debounced timers and page-hide handlers bound once.
  const stateRef = useRef(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Changes to any of these fields require a fresh session write. Runtime-only
  // slices (terrain heightfield, Explore run, camera focus token) are excluded.
  const sessionKey = [
    state.history.revision,
    state.activeTool,
    state.viewMode,
    state.inspectorTab,
    state.panels.left ? "1" : "0",
    state.panels.right ? "1" : "0",
    state.viewport.showGrid ? "1" : "0",
    state.viewport.showAxes ? "1" : "0",
    state.viewport.wireframe ? "1" : "0",
    state.world.brush,
    state.activeLayerId ?? "",
    state.selectedId ?? "",
    state.selectedLayerId ?? "",
  ].join("|");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const current = stateRef.current;
      const savedAt = saveBuilderSession(current);
      dispatch({
        type: "mark-session-saved",
        savedAt,
        revision: current.history.revision,
      });
    }, SESSION_AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timeout);
  }, [sessionKey, dispatch]);

  // Browsers may discard timers while unloading; write synchronously instead.
  useEffect(() => {
    const flush = () => {
      flushBuilderSession(stateRef.current);
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
    };
  }, []);

  const value = useMemo(() => ({ state, dispatch }), [state]);

  return (
    <BuilderContext.Provider value={value}>{children}</BuilderContext.Provider>
  );
}
