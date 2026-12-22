import { useMemo, useReducer, type ReactNode } from "react";
import { BuilderContext } from "./BuilderContext";
import { builderReducer } from "./builderReducer";
import { createInitialBuilderState } from "./initialState";

interface BuilderProviderProps {
  children: ReactNode;
}

/** Provides the builder reducer to every editor component below it. */
export function BuilderProvider({ children }: BuilderProviderProps) {
  const [state, dispatch] = useReducer(
    builderReducer,
    undefined,
    createInitialBuilderState,
  );

  const value = useMemo(() => ({ state, dispatch }), [state]);

  return (
    <BuilderContext.Provider value={value}>{children}</BuilderContext.Provider>
  );
}
